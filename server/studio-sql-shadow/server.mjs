import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { Pool } from 'pg';

const rpc = Object.freeze({
  list_all_feedback: Object.freeze([]),
  list_feedback: Object.freeze(['p_service_key']),
  list_feedback_with_reaction: Object.freeze(['p_service_key', 'p_voter_id']),
  list_all_reviews: Object.freeze(['p_voter_id']),
  list_reviews: Object.freeze(['p_service_key', 'p_voter_id']),
});

function reply(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { return null; }
}

export function makeServer(pool) {
  return createServer({ requestTimeout: 10000 }, async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/health' && req.method === 'GET') {
        await pool.query('select 1');
        return reply(res, 200, { ok: true, mode: 'shadow-read-only' });
      }
      const name = path.slice('/rest/v1/rpc/'.length);
      if (!path.startsWith('/rest/v1/rpc/') || !Object.hasOwn(rpc, name)) return reply(res, 404, { message: 'Not found' });
      if (req.method !== 'POST') return reply(res, 405, { message: 'Method not allowed' });
      const inputs = await readBody(req);
      const names = rpc[name];
      if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs) ||
          Object.keys(inputs).length !== names.length ||
          names.some(key => !Object.hasOwn(inputs, key) ||
            typeof inputs[key] !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(inputs[key]))) {
        return reply(res, 400, { message: 'Invalid request' });
      }
      const args = names.map((_, i) => '$' + (i + 1) + '::text').join(',');
      const { rows } = await pool.query(
        "select coalesce(json_agg(r), '[]'::json) as payload from public." + name + '(' + args + ') r',
        names.map(key => inputs[key]),
      );
      return reply(res, 200, rows[0].payload);
    } catch {
      return reply(res, 503, { message: 'Shadow query unavailable' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.PGDATABASE !== 'studio_shadow' || process.env.PGUSER !== 'studio_shadow_api') {
    throw new Error('An isolated database and login are required');
  }
  const pool = new Pool({ max: 3, connectionTimeoutMillis: 5000, statement_timeout: 5000,
    options: '-c default_transaction_read_only=on' });
  pool.on('error', () => console.error('Shadow pool connection error'));
  const server = makeServer(pool);
  server.listen(Number(process.env.PORT || 8080), '0.0.0.0');
  process.once('SIGTERM', () => server.close(() => pool.end()));
}
