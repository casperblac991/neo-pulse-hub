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
  const OG_IMAGE = "https://neo-pulse-hub.it.com/og-image.png";
  app.use(async (req, res, next) => {
    if (req.method !== "GET" || !req.path.endsWith(".html")) return next();
    try {
      const filePath = path.resolve(distPath, "." + decodeURIComponent(req.path));
      if (!filePath.startsWith(path.resolve(distPath) + path.sep)) return next();
      let html = await fs.promises.readFile(filePath, "utf-8");
      // GA4: one correct ID everywhere. Some blog pages carried a wrong ID
      // (G-BVV5SDM5P) and most guide/article pages had none.
      html = html.split("G-BVV5SDM5P").join("G-JSJYQX8V65");
      if (!html.includes("G-JSJYQX8V65") && html.includes("</head>")) {
        const ga =
          '<script async src="https://www.googletagmanager.com/gtag/js?id=G-JSJYQX8V65"></script>' +
          "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JSJYQX8V65');</script>";
        html = html.replace("</head>", ga + "</head>");
      }
      if (!html.includes('property="og:image"') && html.includes("</head>")) {
        const tags =
          `<meta property="og:image" content="${OG_IMAGE}">` +
          (html.includes('name="twitter:card"') ? "" : '<meta name="twitter:card" content="summary_large_image">') +
          (html.includes('name="twitter:image"') ? "" : `<meta name="twitter:image" content="${OG_IMAGE}">`);
        html = html.replace("</head>", tags + "</head>");
      }
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0" }).send(html);
    } catch {
      next();
    }
  });

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
