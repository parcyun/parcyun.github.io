import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const grants=readFileSync(new URL('./compat-anon-contract.sql',import.meta.url),'utf8');
const readable=new Set([...grants.matchAll(/^grant SELECT on table public\.([a-z_]+) to anon;$/gm)].map(m=>m[1]));
const functions=new Set([...grants.matchAll(/^grant EXECUTE on function public\.([a-z_]+)\(/gm)].map(m=>m[1]));
readable.delete('feedback_votes');
functions.delete('rls_auto_enable');
const browserOrigins=new Set([
  'https://parcyun.github.io',
  'https://tenten-cross-4w2wsa3lwq-du.a.run.app',
  'https://tenten-cross-1093702239224.asia-northeast3.run.app',
]);
const maxBody=65536;
function error(res,status,message){res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({message}));}
async function collect(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>maxBody)return null;chunks.push(chunk);}
  return Buffer.concat(chunks);
}
export function makeGateway({upstream,identity,send=fetch}){
  if (!/^https:\/\/studio-sql-(compat|primary)-[a-z0-9-]+\.[a-z0-9.-]*run\.app$/.test(upstream)) {
    throw Error('Unapproved upstream');
  }
  return createServer({requestTimeout:10000},async(req,res)=>{
    const origin=req.headers.origin;
    res.setHeader('vary','Origin');
    res.setHeader('cache-control','no-store');
    res.setHeader('x-content-type-options','nosniff');
    if(origin&&!browserOrigins.has(origin))return error(res,403,'Origin not allowed');
    if(origin)res.setHeader('access-control-allow-origin',origin);
    if(req.method==='OPTIONS'){
      if(!origin)return error(res,400,'Missing origin');
      res.writeHead(204,{'access-control-allow-methods':'GET, HEAD, POST, OPTIONS',
        'access-control-allow-headers':'apikey, authorization, content-type, accept, prefer, range, range-unit',
        'access-control-max-age':'600'});return res.end();
    }
    try{
      const u=new URL(req.url,'http://local');
      const rpc=u.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1];
      const table=u.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
      if (rpc && (!functions.has(rpc) || req.method!=='POST') ||
          table && (!readable.has(table) || !['GET','HEAD'].includes(req.method) && !(table==='guestbook'&&req.method==='POST')) ||
          !rpc&&!table) return error(res,404,'Route not available');
      const headers={'x-serverless-authorization':'Bearer '+await identity(),accept:'application/json'};
      for(const h of ['content-type','prefer','range','range-unit']){
        if(typeof req.headers[h]==='string')headers[h]=req.headers[h];
      }
      let body;
      if(req.method==='POST'){
        body=await collect(req);
        if(!body)return error(res,413,'Request too large');
        if(!headers['content-type']?.toLowerCase().startsWith('application/json'))return error(res,415,'Expected JSON');
        if(table==='guestbook'){
          let draft;try{draft=JSON.parse(body);}catch{return error(res,400,'Invalid request');}
          if(!draft||Array.isArray(draft)||typeof draft!=='object'||typeof draft.message!=='string'||
            !Object.keys(draft).every(key=>['name','context','message'].includes(key)))return error(res,400,'Invalid guestbook entry');
        }
      }
      const path=u.pathname.slice('/rest/v1'.length);
      const response=await send(upstream+path+u.search,{method:req.method,headers,body,
        redirect:'error',signal:AbortSignal.timeout(9000)});
      for(const h of ['content-type','content-range','range-unit','preference-applied']){
        if(response.headers.has(h))res.setHeader(h,response.headers.get(h));
      }
      res.setHeader('access-control-expose-headers','Content-Range, Range-Unit, Preference-Applied');
      res.writeHead(response.status);
      res.end(Buffer.from(await response.arrayBuffer()));
    }catch{if(!res.headersSent)return error(res,503,'Database API unavailable');res.end();}
  });
}

function metadataIdentity(audience){
  let cached, expires=0;
  return async()=>{
    if(cached&&Date.now()+60000<expires)return cached;
    const url=new URL('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity');
    url.searchParams.set('audience',audience);
    const response=await fetch(url,{headers:{'Metadata-Flavor':'Google'},signal:AbortSignal.timeout(4000)});
    if(!response.ok)throw Error('Identity unavailable');
    const token=(await response.text()).trim();
    const payload=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
    if(!Number.isFinite(payload.exp)||payload.aud!==audience)throw Error('Invalid metadata identity response');
    expires=payload.exp*1000;cached=token;return token;
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const upstream=process.env.STUDIO_DATABASE_UPSTREAM || '';
  makeGateway({upstream,identity:metadataIdentity(upstream)}).listen(Number(process.env.PORT || 8080),'0.0.0.0');
}
