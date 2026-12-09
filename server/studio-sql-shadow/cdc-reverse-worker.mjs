import { Client } from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import { transferOne } from './cdc.mjs';

const env=process.env;
if (env.PGDATABASE!=='studio_online_forward' || env.PGUSER!=='studio_cdc_reverse_reader' ||
    !/^studio_cdc_reverse_apply\.[a-z0-9]+$/.test(env.CDC_TARGET_USER || '') ||
    !/^aws-[0-9]+-ap-northeast-1\.pooler\.supabase\.com$/.test(env.CDC_TARGET_HOST || '') ||
    !env.CDC_TARGET_CA || !env.CDC_TARGET_PASSWORD) throw Error('Wrong reverse replication pair');
const source=new Client({connectionTimeoutMillis:5000,statement_timeout:12000});
const target=new Client({host:env.CDC_TARGET_HOST,port:5432,database:'postgres',user:env.CDC_TARGET_USER,
  password:env.CDC_TARGET_PASSWORD,ssl:{ca:env.CDC_TARGET_CA,rejectUnauthorized:true},connectionTimeoutMillis:5000,
  statement_timeout:12000});
const abort=new AbortController();
process.once('SIGTERM',()=>abort.abort());
for(const c of [source,target])c.on('error',()=>{process.exitCode=1;abort.abort();});
const slot='studio_reverse_1209';
let applied=0,last=0;
const deadline=Date.now()+2220000;
try {
  await Promise.all([source.connect(),target.connect()]);
  const state=await source.query("select 1 from pg_replication_slots where slot_name=$1 and plugin='wal2json' and not temporary",[slot]);
  if(state.rowCount!==1)throw Error('Missing reverse checkpoint');
  console.log(JSON.stringify({state:'reverse-connected'}));
  while (!abort.signal.aborted && Date.now()<deadline) {
    const {rows:[gate]}=await target.query('select studio_route.reverse_allowed() enabled');
    let status='awaiting-authority';
    if(gate.enabled){
      ({status}=await transferOne(source,target,{slot,direction:'reverse'}));
      if(status==='applied')applied++;
    }
    if(Date.now()-last>=5000){
      const {rows:[lag]}=await source.query('select pg_wal_lsn_diff(pg_current_wal_lsn(),confirmed_flush_lsn)::bigint::text bytes,wal_status from pg_replication_slots where slot_name=$1',[slot]);
      if(!lag||['lost','unreserved'].includes(lag.wal_status)||Number(lag.bytes)>268435456)throw Error('Reverse WAL retention safety limit');
      console.log(JSON.stringify({state:status,applied,walBytesBehind:lag.bytes}));
      last=Date.now();
    }
    if(status!=='applied'){try{await delay(500,null,{signal:abort.signal});}catch(error){if(error.name!=='AbortError')throw error;}}
  }
} catch(error){
  console.error(JSON.stringify({state:'reverse-stopped',failure:error.code||'replication-check'}));process.exitCode=1;
} finally {await Promise.allSettled([source.end(),target.end()]);}
