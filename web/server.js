// Serves the page and passes /api/* to the API over the private network (API_URL).
// The browser only ever talks to this app, so the API needs no public address or CORS.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const port = Number(process.env.PORT) || 3000;
const api = (process.env.API_URL || "http://localhost:4000").replace(/\/$/, "");
const root = join(import.meta.dirname, "public");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") return res.writeHead(200).end("ok");

  if (url.pathname.startsWith("/api/")) {
    try {
      const body = ["GET", "HEAD"].includes(req.method) ? undefined : await new Response(req).text();
      const r = await fetch(api + url.pathname.slice(4) + url.search, {
        method: req.method,
        headers: { "content-type": req.headers["content-type"] ?? "application/json" },
        body,
      });
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/json" });
      return res.end(Buffer.from(await r.arrayBuffer()));
    } catch (err) {
      res.writeHead(502, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: `API not reachable at ${api}` }));
    }
  }

  const path = normalize(url.pathname === "/" ? "/index.html" : url.pathname);
  try {
    const file = await readFile(join(root, path));
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(file);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

server.listen(port, () => console.log(`Web on :${port}, API at ${api}`));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
