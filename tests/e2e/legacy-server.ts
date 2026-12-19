/**
 * Serves legacy/ the way Hostinger did (.htaccess): index.html for "/",
 * 404.html with status 404 for unknown paths. Used as the reference site.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const ROOT = path.resolve(process.cwd(), "legacy");
const PORT = Number(process.env.LEGACY_PORT ?? 4401);
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript",
  ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json",
};

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  let p = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
  if (!p.startsWith(ROOT)) { res.writeHead(400).end(); return; }
  if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, "index.html");
  let status = 200;
  if (!existsSync(p) || path.basename(p).startsWith(".")) { p = path.join(ROOT, "404.html"); status = 404; }
  res.writeHead(status, { "Content-Type": TYPES[path.extname(p)] ?? "application/octet-stream" });
  createReadStream(p).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log(`legacy site on http://127.0.0.1:${PORT}`));
