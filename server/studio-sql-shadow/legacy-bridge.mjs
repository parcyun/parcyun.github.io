import { createServer } from 'node:http';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Pool } from 'pg';

const queries = Object.freeze({
  toggle_feedback_like: { field: 'p_post_id', sql: 'select public.toggle_feedback_like($1::bigint,$2::text) as payload' },
  toggle_review_like: { field: 'p_review_id', sql: 'select public.toggle_review_like($1::bigint,$2::text) as payload' },
});
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const json = (res,status,payload) => {
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(payload));
};
async function rawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function makeBridge(pool, secret, now = Date.now) {
  if (!/^[0-9a-f]{64}$/.test(secret)) throw Error('Bridge requires a dedicated secret');
  return createServer({ requestTimeout: 8000 }, async (req,res) => {
    if (req.method === 'POST' && req.url === '/bridge') {
      const timestamp = req.headers['x-studio-timestamp'];
      const signature = req.headers['x-studio-signature'];
      if (typeof timestamp !== 'string' || typeof signature !== 'string' ||
          !/^\d{10}$/.test(timestamp) || !/^[a-f0-9]{64}$/.test(signature) ||
          Math.abs(now()/1000 - Number(timestamp)) > 60) return json(res,401,{message:'Unauthorized'});
      try {
        const raw = await rawBody(req);
        if (!raw) return json(res,413,{message:'Body too large'});
        const expected = createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
        if (!timingSafeEqual(expected,Buffer.from(signature,'hex'))) return json(res,401,{message:'Unauthorized'});
        let body;
        try { body=JSON.parse(raw); } catch { return json(res,400,{message:'Invalid body'}); }
        if (!plain(body) || Object.keys(body).length !== 3 || !uuid.test(body.requestId || '') ||
            typeof body.rpc !== 'string' || !Object.hasOwn(queries,body.rpc) || !plain(body.args) ||
            Object.keys(body.args).length !== 2) return json(res,400,{message:'Invalid RPC'});
        const { field, sql } = queries[body.rpc];
        const id = body.args[field];
        const voter = body.args.p_voter_id;
        if (!Number.isSafeInteger(id) || id < 1 || typeof voter !== 'string' ||
            !/^[a-zA-Z0-9_-]{16,128}$/.test(voter)) return json(res,400,{message:'Invalid RPC arguments'});
        const digest = createHash('sha256').update(JSON.stringify([body.rpc,id,voter])).digest('hex');
        const db = await pool.connect();
        try {
          await db.query('begin');
          await db.query('insert into studio_bridge.receipts(id,digest) values ($1,$2) on conflict do nothing',[body.requestId,digest]);
          const { rows: [receipt] } = await db.query('select digest,response from studio_bridge.receipts where id=$1 for update',[body.requestId]);
          if (receipt.digest !== digest) {
            await db.query('rollback');
            return json(res,409,{message:'Request ID already used'});
          }
          let payload = receipt.response;
          if (payload === null) {
            ({ rows: [{ payload }] } = await db.query(sql,[id,voter]));
            await db.query('update studio_bridge.receipts set response=$2::jsonb where id=$1',[body.requestId,JSON.stringify(payload)]);
          }
          await db.query('commit');
          return json(res,200,payload);
        } catch (error) {
          await db.query('rollback').catch(() => {});
          throw error;
        } finally { db.release(); }
      } catch {
        return json(res,503,{message:'Bridge unavailable'});
      }
    }
    return json(res,404,{message:'Not found'});
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.PGDATABASE !== 'studio_api_compat' || process.env.PGUSER !== 'studio_bridge_probe') {
    throw Error('Bridge rehearsal requires the isolated test database');
  }
  const pool=new Pool({max:3,connectionTimeoutMillis:4000,statement_timeout:5000});
  pool.on('error',()=>console.error('Bridge pool connection error'));
  const server=makeBridge(pool,process.env.STUDIO_BRIDGE_SECRET || '');
  server.listen(Number(process.env.PORT || 8080),'0.0.0.0');
  process.once('SIGTERM',()=>server.close(()=>pool.end()));
}
