import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Pool } from 'pg';

const contract = JSON.parse(readFileSync(new URL('./legacy-write-contract.json', import.meta.url), 'utf8'));
const types = new Set(['text','text[]','integer','bigint','jsonb']);
const queries = new Map();
for (const [name, fields, fieldTypes, isVoid] of contract) {
  if (!/^[a-z_][a-z_0-9]+$/.test(name) || fields.length !== fieldTypes.length ||
      !fields.every(field=>/^p_[a-z_][a-z_0-9]*$/.test(field)) || !fieldTypes.every(type=>types.has(type))) {
    throw Error('Invalid captured RPC contract');
  }
  const spec = {fields,fieldTypes,isVoid,
    sql:'select public.'+name+'('+fieldTypes.map((type,i)=>'$'+(i+1)+'::'+type).join(',')+') as payload'};
  queries.set(name,[...(queries.get(name)||[]),spec]);
}
// The old REST API also allowed one direct table insert. Keep it on the same writer.
queries.set('studio_legacy_guestbook_insert',[{
  fields:['p_context','p_name','p_message','p_approved','p_created_at'],
  fieldTypes:['text','text','text','boolean','text'],
  isVoid:false,
  sql:`insert into public.guestbook(context,name,message,approved,created_at)
        values ($1::text,$2::text,$3::text,$4::boolean,$5::timestamptz)
        returning jsonb_build_object('id',id) as payload`,
}]);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const json = (res,status,payload) => {
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(payload));
};
const send = (res,isVoid,payload) => {
  if (isVoid) {
    res.writeHead(204,{'cache-control':'no-store','x-content-type-options':'nosniff'});
    return res.end();
  }
  return json(res,200,payload);
};
function valid(type,data) {
  if (data === null || type === 'jsonb') return true;
  if (type === 'text') return typeof data === 'string';
  if (type === 'boolean') return typeof data === 'boolean';
  if (type === 'text[]') return Array.isArray(data) && data.every(item => typeof item === 'string');
  if (type === 'integer') return Number.isInteger(data) && data >= -2147483648 && data <= 2147483647;
  return Number.isSafeInteger(data) || (typeof data === 'string' && /^-?[0-9]{1,19}$/.test(data));
}
async function rawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function makeBridge(pool, secret, now = Date.now, authoritative = false) {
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
            typeof body.rpc !== 'string' || !queries.has(body.rpc) || !plain(body.args)) return json(res,400,{message:'Invalid RPC'});
        const spec = queries.get(body.rpc).find(({fields,fieldTypes}) =>
          fields.length===Object.keys(body.args).length && fields.every((field,i)=>
            Object.hasOwn(body.args,field) && valid(fieldTypes[i],body.args[field])));
        if (!spec) return json(res,400,{message:'Invalid RPC arguments'});
        const values = spec.fields.map((field,i)=>spec.fieldTypes[i]==='jsonb' && body.args[field]!==null ?
          JSON.stringify(body.args[field]) : body.args[field]);
        const digest = createHmac('sha256',secret).update('receipt-v1\0').update(JSON.stringify([body.rpc,spec.fields,values])).digest('hex');
        const db = await pool.connect();
        try {
          await db.query('begin');
          await db.query('insert into studio_bridge.receipts(id,digest) values ($1,$2) on conflict do nothing',[body.requestId,digest]);
          const { rows: [receipt] } = await db.query('select digest,response,response is not null as stored from studio_bridge.receipts where id=$1 for update',[body.requestId]);
          if (receipt.digest !== digest) {
            await db.query('rollback');
            return json(res,409,{message:'Request ID already used'});
          }
          let payload = receipt.response;
          if (!receipt.stored) {
            await db.query('set local role anon');
            if (authoritative) await db.query('select studio_runtime.guard_write()');
            ({ rows: [{ payload }] } = await db.query(spec.sql,values));
            await db.query('set local role none');
            await db.query('update studio_bridge.receipts set response=$2::jsonb where id=$1',[body.requestId,JSON.stringify(spec.isVoid ? null : payload)]);
          }
          await db.query('commit');
          return send(res,spec.isVoid,payload);
        } catch (error) {
          await db.query('rollback').catch(() => {});
          throw error;
        } finally { db.release(); }
      } catch (error) {
        if (error?.code === 'P0001') return json(res,400,{message:error.message.slice(0,300)});
        return json(res,503,{message:'Bridge unavailable'});
      }
    }
    return json(res,404,{message:'Not found'});
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const primary=process.env.PGDATABASE==='studio_online_forward' && process.env.PGUSER==='studio_bridge_primary';
  const rehearsal=process.env.PGDATABASE==='studio_api_compat' && process.env.PGUSER==='studio_bridge_probe';
  if (!primary&&!rehearsal) throw Error('Unknown bridge target');
  const pool=new Pool({max:3,connectionTimeoutMillis:4000,statement_timeout:5000});
  pool.on('error',()=>console.error('Bridge pool connection error'));
  const server=makeBridge(pool,process.env.STUDIO_BRIDGE_SECRET || '',Date.now,primary);
  server.listen(Number(process.env.PORT || 8080),'0.0.0.0');
  process.once('SIGTERM',()=>server.close(()=>pool.end()));
}
