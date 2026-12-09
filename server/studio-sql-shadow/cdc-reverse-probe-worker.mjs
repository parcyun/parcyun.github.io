import { Client } from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import { transferOne } from './cdc.mjs';

const env=process.env;
if (env.PGDATABASE!=='studio_api_compat' || env.PGUSER!=='studio_reverse_probe' ||
    !/^studio_rollback_apply\.[a-z0-9]+$/.test(env.CDC_TARGET_USER || '') ||
    !/^aws-[0-9]+-ap-northeast-1\.pooler\.supabase\.com$/.test(env.CDC_TARGET_HOST || '') ||
    !env.CDC_TARGET_CA || !env.CDC_TARGET_PASSWORD) throw Error('Refusing to start outside the isolated reverse probe');
const source=new Client({connectionTimeoutMillis:5000,statement_timeout:12000});
const target=new Client({host:env.CDC_TARGET_HOST,port:5432,database:'postgres',user:env.CDC_TARGET_USER,
  password:env.CDC_TARGET_PASSWORD,ssl:{ca:env.CDC_TARGET_CA,rejectUnauthorized:true},connectionTimeoutMillis:5000,
  statement_timeout:12000});
const abort=new AbortController();
process.once('SIGTERM',()=>abort.abort());
source.on('error',()=>abort.abort());
target.on('error',()=>abort.abort());
const slot='studio_reverse_probe_1209';
let hasSlot=false;
let applied=0;
const deadline=Date.now()+180000;
try {
  await Promise.all([source.connect(),target.connect()]);
  await source.query("select pg_create_logical_replication_slot($1,'wal2json',true)",[slot]);
  hasSlot=true;
  console.log(JSON.stringify({state:'reverse-ready'}));
  while (!abort.signal.aborted && Date.now()<deadline) {
    const {status}=await transferOne(source,target,{slot,direction:'reverse'});
    if(status==='applied'){
      applied++;
      console.log(JSON.stringify({state:'reverse-applied',applied}));
    }
    if(status==='busy' || status==='caught-up'){
      try { await delay(700,null,{signal:abort.signal}); } catch(error) {
        if(error.name!=='AbortError') throw error;
      }
    }
  }
} catch(error){
  console.error(JSON.stringify({state:'reverse-stopped',failure:error.code||'replication-check'}));
  process.exitCode=1;
} finally {
  if (hasSlot) await source.query('select pg_drop_replication_slot($1)',[slot]).catch(()=>{});
  await Promise.allSettled([source.end(),target.end()]);
}
