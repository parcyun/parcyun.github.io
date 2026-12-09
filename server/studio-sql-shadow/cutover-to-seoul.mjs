import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';
import { transferOne } from './cdc.mjs';

assert.equal(process.env.STUDIO_CUTOVER_CONFIRM,'forward-stopped-reverse-ready');
assert.equal(process.env.PGHOST,'127.0.0.1');
assert.equal(process.env.PGDATABASE,'studio_online_forward');
const ref='myeouecgpjxcddemexcg';
const sourceOptions={host:'aws-1-ap-northeast-1.pooler.supabase.com',port:5432,database:'postgres',
  ssl:{ca:readFileSync(process.env.STUDIO_SOURCE_CA,'utf8'),rejectUnauthorized:true},connectionTimeoutMillis:12000};
const source=new Client({...sourceOptions,user:'studio_cutover_operator.'+ref,password:process.env.STUDIO_CUTOVER_SOURCE_PASSWORD});
const forward=new Client({...sourceOptions,user:'studio_cdc_forward.'+ref,password:process.env.STUDIO_FORWARD_PASSWORD});
const target=new Client({connectionTimeoutMillis:5000,statement_timeout:2500});
const reverse=new Client({user:'studio_cdc_reverse_reader',password:process.env.STUDIO_REVERSE_PASSWORD,
  connectionTimeoutMillis:5000,statement_timeout:2500});
const all=[source,forward,target,reverse];
for(const c of all)c.on('error',()=>{});
const tables='career_items career_sections component_design feedback_posts feedback_votes guestbook mongdang_people page_visits resource_hits resources review_votes reviews site_content site_design works'.split(' ');
const hashQuery=tables.map(t=>`select '${t}' as tab,count(*)::text as count,
  md5(coalesce(string_agg(md5(to_jsonb(r)::text),'' order by md5(to_jsonb(r)::text) collate "C"),'')) as digest
  from public.${t} r`).join(' union all ');
const lockArgs='5107946,120904';
let locked=false,cloudOpened=false,switched=false,began=0;
let phase='connect';
const elapsed=()=>Date.now()-began;
const requireTime=()=>{if(elapsed()>1800)throw Error('Write barrier exceeds 1.8 second budget');};
async function differences(){
  const [a,b]=await Promise.all([source.query(hashQuery),target.query(hashQuery)]);
  const bm=new Map(b.rows.map(r=>[r.tab,r]));
  return a.rows.filter(r=>r.count!==bm.get(r.tab)?.count||r.digest!==bm.get(r.tab)?.digest).map(r=>r.tab);
}
try {
  await Promise.all(all.map(async(c,i)=>{
    try{await c.connect();}catch(error){throw Error(['source operator','source WAL','Seoul owner','Seoul WAL'][i]+': '+error.message);}
  }));
  phase='initial-state';
  await Promise.all([source.query("set timezone='UTC'; set statement_timeout='2s'"),target.query("set timezone='UTC'"),forward.query("set statement_timeout='2s'")]);
  const {rows:[cfg]}=await target.query('select slot,seed_snapshot from studio_cdc.forward_seed where id');
  assert.equal(cfg.slot,'studio_forward_1209');
  const readSource=()=>source.query('select writer,epoch::text from studio_route.control where singleton');
  assert.deepEqual((await readSource()).rows,[{writer:'source',epoch:'0'}]);
  const {rows:[cloud]}=await target.query('select accept_writes from studio_runtime.control where singleton');
  assert.equal(cloud.accept_writes,false);
  const {rows:[reverseSlot]}=await reverse.query("select active,temporary from pg_replication_slots where slot_name='studio_reverse_1209'");
  assert.deepEqual(reverseSlot,{active:false,temporary:false});

  // Catch up before touching the admission lock. Source remains the only writer.
  phase='drain-forward';
  for(let i=0;i<120;i++){
    const r=await transferOne(forward,target,{slot:cfg.slot,direction:'forward',seedSnapshot:cfg.seed_snapshot});
    if(r.status==='caught-up')break;
    if(r.status==='busy'||i===119)throw Error('Forward reader not quiesced');
  }
  const preflight=await differences();
  if(preflight.length)throw Error('Replica differs before fence: '+preflight.join(','));

  phase='seal-writes';
  for(let i=0;i<20;i++){
    if((await source.query('select pg_try_advisory_lock('+lockArgs+') ok')).rows[0].ok){locked=true;break;}
    await delay(25);
  }
  if(!locked)throw Error('In-flight writes did not drain; retry without flipping');
  began=Date.now();
  for(let i=0;i<8;i++){
    requireTime();
    const r=await transferOne(forward,target,{slot:cfg.slot,direction:'forward',seedSnapshot:cfg.seed_snapshot});
    if(r.status==='caught-up')break;
    if(r.status==='busy'||i===7)throw Error('Forward reader not quiesced at fence');
  }
  const mismatched=await differences();
  if(mismatched.length)throw Error('Replica differs at fence: '+mismatched.join(','));
  requireTime();
  const {rows:seq}=await source.query("select sequencename,start_value::text,last_value::text from pg_sequences where schemaname='public' order by sequencename");
  assert.equal(seq.length,3);
  for(const item of seq) {
    assert.match(item.sequencename,/^[a-z_]+$/);
    await target.query('select setval($1::regclass,$2::bigint,$3)',[
      'public.'+item.sequencename,item.last_value??item.start_value,item.last_value!==null]);
  }
  requireTime();
  await reverse.query("select pg_replication_slot_advance('studio_reverse_1209',pg_current_wal_flush_lsn())");
  requireTime();
  const prepared=await target.query('update studio_runtime.control set accept_writes=true,epoch=1 where singleton and not accept_writes and epoch=0');
  assert.equal(prepared.rowCount,1);
  cloudOpened=true;
  requireTime();
  const changed=await source.query("update studio_route.control set writer='seoul',epoch=1 where singleton and writer='source' and epoch=0");
  assert.equal(changed.rowCount,1);
  switched=true;
  console.log(JSON.stringify({writer:'seoul',epoch:1,matchedTables:tables.length,sequences:seq.length,writeBarrierMs:elapsed()}));
} catch(error) {
  if(cloudOpened&&!switched){
    // Do not close the new owner on an ambiguous COMMIT response.
    try{
      const {rows:[s]}=await source.query('select writer from studio_route.control where singleton');
      if(s.writer==='source')await target.query('update studio_runtime.control set accept_writes=false,epoch=0 where singleton');
      else console.error('Source acknowledgement uncertain: source routes to Seoul; Cloud writer left open');
    }catch{console.error('Writer state uncertain; inspect both sides before retrying');}
  }
  console.error('Cutover coordination ('+phase+'):',error.code||error.message);
  process.exitCode=1;
} finally {
  if(locked)await source.query('select pg_advisory_unlock('+lockArgs+')').catch(()=>{});
  await Promise.allSettled(all.map(c=>c.end()));
}
