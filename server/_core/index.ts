import "dotenv/config";
import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import { createServer } from "http";
import net from "net";
import path from "path";
import fs from "fs";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { affiliateDisclosure, getPublicAffiliateStatus, listAffiliatePrograms } from "../affiliate-registry";
import { runCopilot } from "../ai-orchestrator";
import { getAllProducts, getAllBlogPosts } from "../db";
import { chatAnswerResponse, parseChatRequest, parseSubscribeRequest } from "../chat-contract";

type CpagripEvent = { sequence: number; timestamp: string; createdAt: number; offerId: string; payout: number };
type CpagripSession = { createdAt: number; nextSequence: number; events: CpagripEvent[] };

// This in-memory state is intentionally bounded and ephemeral. Events are lost on restart
// and are not shared between server instances; this receiver is for short-lived attribution.
const cpagripSessions = new Map<string, CpagripSession>();
const CPAGRIP_SESSION_TTL_MS = 30 * 60 * 1000;
const CPAGRIP_MAX_SESSIONS = 10_000;
const CPAGRIP_ID_PATTERN = /^(nph|mw|adw)_[a-f0-9]{32}$/;
let cpagripLastPruneAt = 0;
const CPAGRIP_SITE_PREFIX: Record<string, string> = {
  "neo-pulse-hub.it.com": "nph",
  "www.neo-pulse-hub.it.com": "nph",
  "mindweave.store": "mw",
  "www.mindweave.store": "mw",
  "aidreamweaver.store": "adw",
  "www.aidreamweaver.store": "adw",
};
const CPAGRIP_ALLOWED_ORIGINS = new Set(Object.keys(CPAGRIP_SITE_PREFIX).map((hostname) => `https://${hostname}`));

function pruneCpagripSessions(now = Date.now()) {
  if (now - cpagripLastPruneAt < 60_000) return;
  cpagripLastPruneAt = now;
  cpagripSessions.forEach((session, trackingId) => {
    if (now - session.createdAt >= CPAGRIP_SESSION_TTL_MS) cpagripSessions.delete(trackingId);
  });
}

function requestHostname(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function cpagripRequestSite(req: express.Request, res: express.Response): string | null {
  res.setHeader("Vary", "Origin");
  const origin = req.get("Origin");
  let hostname: string | null;
  if (origin) {
    if (!CPAGRIP_ALLOWED_ORIGINS.has(origin)) return null;
    hostname = requestHostname(origin);
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    hostname = requestHostname(req.get("Host"));
  }
  return hostname ? CPAGRIP_SITE_PREFIX[hostname] || null : null;
}

function configureCpagripPreflight(req: express.Request, res: express.Response) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  const site = cpagripRequestSite(req, res);
  if (!site) {
    res.status(403).end();
    return;
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Accept");
  res.status(204).end();
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  console.log(`[neo-pulse] booting production server; PORT=${process.env.PORT || "3000"}`);
  const app = express();
  const server = createServer(app);
  // Keep API payloads bounded; binary uploads should use object storage directly.
  app.use(express.json({ limit: "1mb", strict: true }));
  app.use(express.urlencoded({ limit: "100kb", extended: false, parameterLimit: 100 }));
  app.options("/api/cpagrip/register", configureCpagripPreflight);
  app.options("/api/cpagrip/status", configureCpagripPreflight);
  app.get("/api/cpagrip/register", (req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    const sitePrefix = cpagripRequestSite(req, res);
    if (!sitePrefix) {
      res.status(403).end();
      return;
    }
    const trackingId = typeof req.query.tracking_id === "string" ? req.query.tracking_id : "";
    const match = CPAGRIP_ID_PATTERN.exec(trackingId);
    if (!match || match[1] !== sitePrefix) {
      res.status(400).end();
      return;
    }
    const now = Date.now();
    pruneCpagripSessions(now);
    if (!cpagripSessions.has(trackingId)) {
      while (cpagripSessions.size >= CPAGRIP_MAX_SESSIONS) {
        const oldestId = cpagripSessions.keys().next().value;
        if (oldestId === undefined) break;
        cpagripSessions.delete(oldestId);
      }
      cpagripSessions.set(trackingId, { createdAt: now, nextSequence: 1, events: [] });
    }
    res.status(204).end();
  });
  app.get("/api/cpagrip/status", (req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    const sitePrefix = cpagripRequestSite(req, res);
    if (!sitePrefix) {
      res.status(403).json({ events: [] });
      return;
    }
    const trackingId = typeof req.query.tracking_id === "string" ? req.query.tracking_id : "";
    const match = CPAGRIP_ID_PATTERN.exec(trackingId);
    if (!match || match[1] !== sitePrefix) {
      res.status(200).json({ events: [] });
      return;
    }
    const afterRaw = typeof req.query.after === "string" ? req.query.after : "0";
    const after = /^\d+$/.test(afterRaw) ? Number(afterRaw) : Number.NaN;
    if (!Number.isSafeInteger(after) || after < 0) {
      res.status(400).json({ events: [] });
      return;
    }
    const now = Date.now();
    pruneCpagripSessions(now);
    const session = cpagripSessions.get(trackingId);
    const events = session
      ? session.events.filter((event) => event.sequence > after).map(({ sequence, timestamp }) => ({ sequence, timestamp }))
      : [];
    res.status(200).json({ events });
  });
  app.post("/api/cpagrip/postback", (req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    const expectedPassword = process.env.CPAGRIP_POSTBACK_PASSWORD;
    if (!expectedPassword) {
      res.status(503).type("text/plain").send("Unavailable");
      return;
    }
    const submittedPassword = typeof req.body?.password === "string" ? req.body.password : "";
    const expectedDigest = createHash("sha256").update(expectedPassword, "utf8").digest();
    const submittedDigest = createHash("sha256").update(submittedPassword, "utf8").digest();
    if (!timingSafeEqual(expectedDigest, submittedDigest)) {
      res.status(401).type("text/plain").send("Unauthorized");
      return;
    }
    const trackingId = typeof req.body?.tracking_id === "string" ? req.body.tracking_id : "";
    if (!CPAGRIP_ID_PATTERN.test(trackingId)) {
      res.status(400).type("text/plain").send("Invalid tracking_id");
      return;
    }
    const offerId = typeof req.body?.offer_id === "string" ? req.body.offer_id.trim() : "";
    const payoutText = typeof req.body?.payout === "string" ? req.body.payout.trim() : "";
    const payout = Number(payoutText);
    if (!offerId || offerId.length > 200 || !payoutText || !Number.isFinite(payout) || payout < 0) {
      res.status(400).type("text/plain").send("Invalid callback fields");
      return;
    }
    const now = Date.now();
    pruneCpagripSessions(now);
    const session = cpagripSessions.get(trackingId);
    if (!session) {
      res.status(404).type("text/plain").send("Unknown tracking_id");
      return;
    }
    const duplicate = session.events.some((event) => now - event.createdAt < 60_000 && event.offerId === offerId && event.payout === payout);
    if (!duplicate) {
      session.events.push({ sequence: session.nextSequence++, timestamp: new Date(now).toISOString(), createdAt: now, offerId, payout });
      if (session.events.length > 100) session.events.splice(0, session.events.length - 100);
    }
    res.status(200).type("text/plain").send("OK");
  });
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.get("/healthz", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: "neo-pulse-hub",
      environment: process.env.NODE_ENV || "development",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });
  app.get("/site-version.json", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    const versionPath = path.join(import.meta.dirname, "public", "site-version.json");
    try {
      const metadata = JSON.parse(fs.readFileSync(versionPath, "utf8"));
      if (metadata && typeof metadata.homeVersion === "string" && metadata.homeVersion.trim()) {
        res.status(200).json(metadata);
        return;
      }
      res.status(503).json({ error: "Build version metadata is invalid" });
    } catch (error) {
      console.error("[site-version] Unable to read build metadata:", error);
      res.status(503).json({ error: "Build version metadata is unavailable" });
    }
  });
  app.get("/api/affiliate/programs", (_req, res) => {
    res.status(200).json({
      success: true,
      programs: listAffiliatePrograms(),
      disclosure: affiliateDisclosure,
    });
  });
  app.get("/api/affiliate/status", (_req, res) => {
    res.status(200).json({
      success: true,
      networks: getPublicAffiliateStatus(),
      note: "Credential presence is reported without exposing secret values. Network activation still requires explicit approval.",
    });
  });
  // Compatibility endpoints used by the original storefront.
  app.get("/api/products", async (_req, res) => {
    try {
      res.status(200).json(await getAllProducts());
    } catch (error) {
      console.error("[legacy-products]", error);
      res.status(252);
      return;
    }
  });
  app.post("/api/chat", async (req, res) => {
    // Canonical contract {message} -> {answer}; {prompt}/{messages[]} and
    // reply/content aliases are compatibility only (see chat-contract.ts).
    const parsed = parseChatRequest(req.body);
    if (!parsed) {
      res.status(400).json({ success: false, error: "INVALID_MESSAGE", message: "message must be between 1 and 1400 characters" });
      return;
    }
    const { message, language, history } = parsed;
    try {
      const upstream = await fetch("https://mindweave.store/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://neo-pulse-hub.it.com" },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ site: "neo", language, message, history }),
      });
      const data: any = await upstream.json().catch(() => ({}));
      const answer = data.answer || data.reply || data.content;
      if (!upstream.ok || !answer) throw new Error("assistant upstream failed");
      res.status(200).json(chatAnswerResponse(String(answer)));
    } catch (error) {
      console.error("[chat]", error);
      res.status(200).json(chatAnswerResponse(language === "ar"
        ? "أقدر أساعدك تختار منتجاً تقنياً: قل لي نوع المنتج وميزانيتك واستعمالك، وسأرشح لك الفئة المناسبة. الشراء والسعر النهائي والشحن والإرجاع عند أمازون أو AliExpress. الأدلة في /blog.html وحاسبة الخصم في /price-drop-checker.html. شنو المنتج اللي كتقلب عليه؟"
        : "I can help you choose tech: tell me the product type, budget and main use, and I will suggest the right category. Checkout, final price, shipping and returns happen on Amazon or AliExpress. Guides: /blog.html, price checker: /price-drop-checker.html. What are you looking for?",
        { fallback: true }));
    }
  });
  app.post("/api/subscribe", async (req, res) => {
    // Explicit consent first, then real storage. Never claim success for an
    // address that was not stored: unconfigured/failing storage is an
    // explicit error the form can show while keeping the entered email.
    const parsed = parseSubscribeRequest(req.body);
    if ("error" in parsed) {
      res.status(parsed.status).json({ success: false, ok: false, error: parsed.error });
      return;
    }
    const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
    const supabaseKey = process.env.SUPABASE_ANON_KEY || "";
    if (!supabaseUrl || !supabaseKey) {
      res.status(503).json({ success: false, ok: false, error: "storage_not_configured", message: "Newsletter storage is not configured on this server." });
      return;
    }
    try {
      const stored = await fetch(supabaseUrl + "/rest/v1/rpc/subscribe_to_newsletter", {
        method: "POST",
        headers: { apikey: supabaseKey, Authorization: "Bearer " + supabaseKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ p_email: parsed.email, p_source: parsed.source, p_consent: true }),
      });
      if (!stored.ok) throw new Error("newsletter storage failed: " + stored.status);
      let confirmationSent = false;
      try {
        const confirm = await fetch(supabaseUrl + "/functions/v1/request-confirmation", {
          method: "POST",
          headers: { apikey: supabaseKey, Authorization: "Bearer " + supabaseKey, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ email: parsed.email, lang: parsed.lang }),
        });
        const confirmBody: any = await confirm.json().catch(() => ({}));
        confirmationSent = confirmBody.sent === true;
      } catch { confirmationSent = false; }
      res.status(200).json({ success: true, ok: true, confirmationSent });
    } catch (error) {
      console.error("[subscribe]", error);
      res.status(502).json({ success: false, ok: false, error: "storage_failed", message: "Could not store the subscription. Please try again." });
    }
  });
  app.post("/api/track-click", (_req, res) => {
    res.status(204).end();
  });
  const siteUrl = (process.env.SITE_URL || "https://neo-pulse-hub.it.com").replace(/\/$/, "");
  // Serve the full static sitemap.xml (25+ URLs incl. blog articles and guide
  // pages) so crawlers can discover all published content. In the bundled
  // production build the sitemap is copied next to the server entry inside
  // dist/, so resolve from import.meta.dirname first and fall back to the
  // repository root for development runs.
  const sitemapCandidates = [
    path.join(import.meta.dirname, "sitemap.xml"),
    path.join(import.meta.dirname, "public", "sitemap.xml"),
    path.join(import.meta.dirname, "..", "..", "sitemap.xml"),
  ];
  const sitemapPath = sitemapCandidates.find((candidate) => fs.existsSync(candidate));
  app.get("/sitemap.xml", (_req, res) => {
    if (sitemapPath) {
      try {
        const sitemap = fs.readFileSync(sitemapPath, "utf-8");
        res.type("application/xml").send(sitemap);
        return;
      } catch {
        console.error("[sitemap] failed to read", sitemapPath);
      }
    }
    const publicRoutes = ["/", "/products", "/blogs", "/videos", "/affiliate-programs"];
    const urls = publicRoutes
      .map((route) => `  <url><loc>${siteUrl}${route}</loc><changefreq>${route === "/" ? "daily" : "weekly"}</changefreq><priority>${route === "/" ? "1.0" : "0.7"}</priority></url>`)
      .join("\n");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send([
      "User-agent: *",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /copilot",
      `Sitemap: ${siteUrl}/sitemap.xml`,
      "",
    ].join("\n"));
  });
  // Preserve the original catalog media paths used by products.json.
  const publishedAssets = path.join(import.meta.dirname, "public");
  app.use("/images", express.static(path.join(publishedAssets, "images"), { maxAge: "1d" }));
  // Keep the original 52 HTML articles reachable while the new React library grows.
  app.use("/legacy-blog", express.static(path.join(publishedAssets, "legacy-blog"), { maxAge: "1h" }));
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
