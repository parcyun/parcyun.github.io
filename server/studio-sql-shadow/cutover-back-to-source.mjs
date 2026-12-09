import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';

assert.equal(process.env.STUDIO_CUTOVER_CONFIRM,'reverse-worker-live');
assert.equal(process.env.PGHOST,'127.0.0.1');
assert.equal(process.env.PGDATABASE,'studio_online_forward');
const source=new Client({host:'aws-1-ap-northeast-1.pooler.supabase.com',port:5432,database:'postgres',
  user:'studio_cutover_operator.myeouecgpjxcddemexcg',password:process.env.STUDIO_CUTOVER_SOURCE_PASSWORD,
  ssl:{ca:readFileSync(process.env.STUDIO_SOURCE_CA,'utf8'),rejectUnauthorized:true},connectionTimeoutMillis:5000,statement_timeout:2000});
const target=new Client({connectionTimeoutMillis:5000,statement_timeout:2000});
for(const c of [source,target])c.on('error',()=>{});
const names='career_items career_sections component_design feedback_posts feedback_votes guestbook mongdang_people page_visits resource_hits resources review_votes reviews site_content site_design works'.split(' ');
const q=names.map(t=>`select '${t}' as tab,count(*)::text as n,
  md5(coalesce(string_agg(md5(to_jsonb(r)::text),'' order by md5(to_jsonb(r)::text) collate "C"),'')) as hash from public.${t} r`).join(' union all ');
const lock='5107946,120904';
let sourceLock=false,targetLock=false,cloudClosed=false,switched=false;
const state=()=>source.query('select writer,epoch::text from studio_route.control where singleton');
try {
  await Promise.all([source.connect(),target.connect()]);
  await Promise.all([source.query("set timezone='UTC'"),target.query("set timezone='UTC'")]);
  assert.deepEqual((await state()).rows,[{writer:'seoul',epoch:'1'}]);
  const cloud=(await target.query('select accept_writes,epoch::text from studio_runtime.control where singleton')).rows[0];
  assert.deepEqual(cloud,{accept_writes:true,epoch:'1'});
  // Acquire source first: a legacy request holds this lock before it calls Seoul.
  for(let i=0;i<24;i++){
    if((await source.query('select pg_try_advisory_lock('+lock+') ok')).rows[0].ok){sourceLock=true;break;}
    await delay(20);
  }
  if(!sourceLock)throw Error('Legacy requests are still running');
  const start=Date.now();
  if(!(await target.query('select pg_try_advisory_lock('+lock+') ok')).rows[0].ok)throw Error('Seoul has an in-flight write');
  targetLock=true;
  let equal=false;
  for(let i=0;i<5&&Date.now()-start<1150;i++){
    const [s,t]=await Promise.all([source.query(q),target.query(q)]);
    const bm=new Map(t.rows.map(r=>[r.tab,r]));
    equal=s.rows.every(r=>r.n===bm.get(r.tab)?.n && r.hash===bm.get(r.tab)?.hash);
    if(equal)break;
    await delay(80);
  }
  if(!equal)throw Error('Reverse replica has not drained; Seoul remains authoritative');
  const {rows:seq}=await target.query("select sequencename,start_value::text,last_value::text from pg_sequences where schemaname='public' order by sequencename");
  assert.equal(seq.length,3);
  for(const item of seq) {
    assert.match(item.sequencename,/^[a-z_]+$/);
    await source.query('select setval($1::regclass,$2::bigint,$3)',[
      'public.'+item.sequencename,item.last_value??item.start_value,item.last_value!==null]);
  }
  if(Date.now()-start>1600)throw Error('Rollback barrier time budget exceeded');
  assert.equal((await target.query('update studio_runtime.control set accept_writes=false,epoch=2 where singleton and accept_writes and epoch=1')).rowCount,1);
  cloudClosed=true;
  assert.equal((await source.query("update studio_route.control set writer='source',epoch=2 where singleton and writer='seoul' and epoch=1")).rowCount,1);
  switched=true;
  console.log(JSON.stringify({writer:'source',epoch:2,matchedTables:names.length,writeBarrierMs:Date.now()-start}));
} catch(error){
  if(cloudClosed&&!switched) {
    try{
      if((await state()).rows[0]?.writer==='seoul')await target.query('update studio_runtime.control set accept_writes=true,epoch=1 where singleton');
    }catch{console.error('Writer state uncertain; inspect both sides before retrying');}
  }
  console.error('Rollback coordination:',error.code||error.message);
  process.exitCode=1;
} finally {
  if(targetLock)await target.query('select pg_advisory_unlock('+lock+')').catch(()=>{});
  if(sourceLock)await source.query('select pg_advisory_unlock('+lock+')').catch(()=>{});
  await Promise.allSettled([source.end(),target.end()]);
}
