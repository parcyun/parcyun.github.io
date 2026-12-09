import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { Client } from 'pg';

assert.equal(process.env.PGHOST,'127.0.0.1');
assert.equal(process.env.PGDATABASE,'studio_api_compat');
const endpoint='https://studio-legacy-bridge-probe-1093702239224.asia-northeast3.run.app/bridge';
const key=process.env.STUDIO_BRIDGE_SECRET;
assert(/^[0-9a-f]{64}$/.test(key || ''));
const db = new Client({connectionTimeoutMillis:5000});
const mark = randomUUID();
const path = '/studio-bridge-rehearsal-' + mark + '/';
const text = '검증 전용 마이그레이션 문장 ' + mark;
const requests = [];
let restoreAdmin;
async function invoke(req){
  const raw=JSON.stringify(req);
  const ts=String(Math.floor(Date.now()/1000));
  const signature=createHmac('sha256',key).update(ts+'.'+raw).digest('hex');
  const r=await fetch(endpoint,{method:'POST',body:raw,headers:{
    'content-type':'application/json','x-studio-timestamp':ts,'x-studio-signature':signature,
  },signal:AbortSignal.timeout(12000)});
  const value=await r.text();
  return {status:r.status,payload:value ? JSON.parse(value) : null};
}
async function retry(rpc,args,status){
  const req={requestId:randomUUID(),rpc,args};requests.push(req.requestId);
  const first=await invoke(req);
  assert.equal(first.status,status,rpc+' initial status');
  const repeat=await invoke(req);
  assert.deepEqual(repeat,first,rpc+' duplicate response');
  return first.payload;
}
function checkNumber(result,name,expected) {
  assert.equal(Number(result.rows[0][name]),expected);
}
await db.connect();
try {
  await retry('submit_feedback',{p_body:text,p_source_path:'/world-map/',p_author_id:mark},200);
  const retired = await retry('submit_review',{p_rating:5,p_body:text},200);
  assert.equal(retired.ok,false,'Retired overload must preserve the source refresh response');
  const accepted = await retry('submit_review',{p_rating:5,p_body:text,p_service_key:'geoweb',p_voter_id:mark},200);
  assert.equal(accepted.ok,true);
  checkNumber(await db.query('select count(*) n from feedback_posts where body=$1',[text]),'n',1);
  checkNumber(await db.query('select count(*) n from reviews where body=$1',[text]),'n',1);

  await retry('bump_visit',{p_path:path},200);
  checkNumber(await db.query('select sum(count) total from page_visits where path=$1',[path]),'total',1);
  // Use a test-only fixture ID. No catalog item or production counter is modified.
  await retry('bump_resource',{p_resource_id:mark,p_kind:'click'},204);
  checkNumber(await db.query('select sum(count) total from resource_hits where resource_id=$1',[mark]),'total',1);

  const admin = await invoke({requestId:randomUUID(),rpc:'admin_save_content',
    args:{p_pw:'invalid-'+mark,p_key:'bridge_probe_'+mark,p_value:'must not be written'}});
  assert.equal(admin.status,400);
  checkNumber(await db.query('select count(*) n from site_content where key=$1',['bridge_probe_'+mark]),'n',0);
  // Verify the privileged mutation with a disposable credential, never the real admin password.
  const {rows:[definition]} = await db.query("select pg_get_functiondef('public.admin_check(text)'::regprocedure) definition");
  restoreAdmin=definition.definition;
  await db.query("create or replace function public.admin_check(p_pw text) returns boolean language sql security definer set search_path='' as $$ select p_pw='probe-"+mark+"' $$");
  await retry('admin_save_content',{p_pw:'probe-'+mark,p_key:'bridge_probe_'+mark,p_value:'staged change'},204);
  checkNumber(await db.query('select count(*) n from site_content where key=$1 and value=$2',['bridge_probe_'+mark,'staged change']),'n',1);
  console.log('Existing submissions, counters, 204 retry, and admin password enforcement passed on test Cloud Run');
} finally {
  try {
    if(restoreAdmin) await db.query(restoreAdmin);
    await db.query('delete from public.site_content where key=$1',['bridge_probe_'+mark]);
    await db.query('delete from public.feedback_posts where body=$1',[text]);
    await db.query('delete from public.reviews where body=$1',[text]);
    await db.query('delete from public.page_visits where path=$1',[path]);
    await db.query('delete from public.resource_hits where resource_id=$1',[mark]);
    await db.query('delete from studio_bridge.receipts where id=any($1::uuid[])',[requests]);
  } finally { await db.end(); }
}
