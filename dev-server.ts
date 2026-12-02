import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");
const PORT = Number(process.env.PORT ?? 3000);
const HOST = "0.0.0.0";
const SERVE_ONLY = process.argv.includes("--serve-only");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

async function start(): Promise<void> {
  if (!SERVE_ONLY) {
    const ctx = await esbuild.context({
      entryPoints: [path.join(__dirname, "client.ts")],
      bundle: true,
      format: "esm",
      sourcemap: true,
      outfile: path.join(PUBLIC_DIR, "bundle.js"),
    });
    await ctx.rebuild();
    await ctx.watch();
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = (req.url ?? "/").split("?")[0];
    const relPath = reqUrl === "/" ? "index.html" : reqUrl.replace(/^\/+/, "");
    const safePath = path.resolve(PUBLIC_DIR, relPath);

    if (safePath !== PUBLIC_DIR && !safePath.startsWith(PUBLIC_DIR + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    try {
      const data = await readFile(safePath);
      const ext = path.extname(safePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      });
      res.end(data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`Static dev server running at http://${HOST}:${PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
