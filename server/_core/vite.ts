import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  // Inject og:image/twitter:image into static HTML pages that lack them
  // (111 of 127 guide/article pages had none, so social shares showed no
  // image). Server-side so crawlers see it; future articles are covered too.
  const OG_IMAGE = "https://neo-pulse-hub.it.com/images/NPH-001.jpg";
  app.use(async (req, res, next) => {
    if (req.method !== "GET" || !(req.path.endsWith(".html") || req.path === "/")) return next();
    try {
      const reqPath = req.path === "/" ? "/index.html" : req.path;
      const filePath = path.resolve(distPath, "." + decodeURIComponent(reqPath));
      if (!filePath.startsWith(path.resolve(distPath) + path.sep)) return next();
      let html = await fs.promises.readFile(filePath, "utf-8");
      // Privacy (2026-12-21): GA/AdSense are OFF by default. Never inject
      // gtag directly; scripts/consent.js loads measurement only after the
      // visitor explicitly accepts from the small footer settings link.
      html = html.replace(/<script[^>]*src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=[^"]*"[^>]*><\/script>/gi, "");
      html = html.replace(/<script[^>]*src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=[^"]*"[^>]*><\/script>/gi, "");
      if (!html.includes("scripts/consent.js") && html.includes("</body>")) {
        const depth = Math.max(0, reqPath.split("/").length - 2);
        const prefix = "../".repeat(depth);
        html = html.replace("</body>", '<script defer src="' + prefix + 'scripts/consent.js"></script></body>');
      }
      if (!html.includes('property="og:image"') && html.includes("</head>")) {
        const tags =
          `<meta property="og:image" content="${OG_IMAGE}">` +
          (html.includes('name="twitter:card"') ? "" : '<meta name="twitter:card" content="summary_large_image">') +
          (html.includes('name="twitter:image"') ? "" : `<meta name="twitter:image" content="${OG_IMAGE}">`);
        html = html.replace("</head>", tags + "</head>");
      }
      // Affiliate repair (2026-12-20): blog pages referenced the tracker
      // as ../scripts/... from blog/ar|en (depth 2), so it 404'd and GA
      // affiliate_click never fired on guide/article pages. Normalise to
      // the absolute path, inject it where missing, and tag any untagged
      // amazon.com href so no click loses the Associates tag.
      html = html.replace(
        /src="(?:\.\.\/|\/)*scripts\/affiliate-tracker\.js"/g,
        'src="/scripts/affiliate-tracker.js"'
      );
      if (!html.includes("affiliate-tracker.js") && html.includes("</body>")) {
        html = html.replace(
          "</body>",
          '<script src="/scripts/affiliate-tracker.js" defer></script></body>'
        );
      }
      html = html.replace(
        /href="(https:\/\/www\.amazon\.com\/[^"]*)"/g,
        (m, url) =>
          url.includes("tag=")
            ? m
            : `href="${url}${url.includes("?") ? (url.includes("&amp;") ? "&amp;" : "&") : "?"}tag=neopulsehub09-20"`
      );
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0" }).send(html);
    } catch {
      next();
    }
  });

  app.use(express.static(distPath));

  // Clean URLs (/products -> products.html, /blog -> blog.html) and a real
  // 404 for unknown paths. Never soft-404 unknown URLs with the homepage.
  app.use("*", async (req, res) => {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({ success: false, error: "Not found" });
    }
    if ((req.method === "GET" || req.method === "HEAD") && !path.extname(req.path)) {
      const clean = req.path.replace(/\/+$/, "") || "/index";
      // React app shell only for its two app routes; every other unknown
      // path falls through to the real 404 below (no soft-404).
      if (clean === "/dashboard" || clean === "/copilot") {
        const appShell = path.resolve(distPath, "app.html");
        if (fs.existsSync(appShell)) return res.sendFile(appShell);
      }
      const filePath = path.resolve(distPath, "." + decodeURIComponent(clean) + ".html");
      if (filePath.startsWith(path.resolve(distPath) + path.sep) && fs.existsSync(filePath)) {
        return res.sendFile(filePath);
      }
    }
    const notFound = path.resolve(distPath, "404.html");
    if (fs.existsSync(notFound)) return res.status(404).sendFile(notFound);
    return res.status(404).type("text/plain").send("404 Not Found");
  });
}
