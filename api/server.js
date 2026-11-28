// Notes API: GET/POST/DELETE /notes, GET /health. Postgres via DATABASE_URL.
import http from "node:http";
import pg from "pg";

const port = Number(process.env.PORT) || 4000;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
let ready = false;

// The database may start after us (all apps deploy together), so keep trying.
async function connect() {
  for (let i = 1; ; i++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS notes (
        id serial PRIMARY KEY,
        text text NOT NULL CHECK (length(text) BETWEEN 1 AND 500),
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
      ready = true;
      console.log("Connected to the database");
      return;
    } catch (err) {
      console.log(`Database not ready (try ${i}): ${err.message}`);
      await new Promise((r) => setTimeout(r, Math.min(i, 10) * 1000));
    }
  }
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error("Body too large");
  }
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/health") return send(res, ready ? 200 : 503, { ok: ready });
    if (!ready) return send(res, 503, { error: "Database is starting, try again in a moment" });

    if (url.pathname === "/notes" && req.method === "GET") {
      const { rows } = await pool.query("SELECT id, text, created_at FROM notes ORDER BY id DESC LIMIT 100");
      return send(res, 200, rows);
    }
    if (url.pathname === "/notes" && req.method === "POST") {
      const { text } = await readJson(req);
      if (typeof text !== "string" || !text.trim() || text.length > 500)
        return send(res, 400, { error: "text must be 1-500 characters" });
      const { rows } = await pool.query("INSERT INTO notes (text) VALUES ($1) RETURNING id, text, created_at", [text.trim()]);
      return send(res, 201, rows[0]);
    }
    const m = url.pathname.match(/^\/notes\/(\d+)$/);
    if (m && req.method === "DELETE") {
      await pool.query("DELETE FROM notes WHERE id = $1", [Number(m[1])]);
      return send(res, 204, {});
    }
    send(res, 404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: "Something went wrong" });
  }
});

server.listen(port, () => console.log(`API on :${port}`));
connect();

for (const sig of ["SIGTERM", "SIGINT"])
  process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
