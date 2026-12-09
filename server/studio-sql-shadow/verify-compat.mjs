import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const original = 'https://myeouecgpjxcddemexcg.supabase.co/rest/v1';
const staging = process.env.STUDIO_COMPAT_URL;
const token = process.env.STUDIO_COMPAT_ID_TOKEN;
assert.match(staging, /^https:\/\/studio-sql-compat-[a-z0-9-]+\.[a-z0-9.-]*run\.app$/);
assert(token);
const anon = readFileSync(new URL('../../public/feedback-board.js', import.meta.url), 'utf8').match(/SUPABASE_ANON_KEY = '([^']+)'/)[1];
const prodHeaders = { apikey: anon, authorization: 'Bearer ' + anon };
const testHeaders = { 'x-serverless-authorization': 'Bearer ' + token };
const voter = randomUUID();
const rpc = (fn, args) => ['POST', '/rpc/' + fn, args];
const get = path => ['GET', path];
async function call(base, auth, [method, path, args]) {
  const r = await fetch(base + path, { method, headers: { ...auth, 'content-type': 'application/json' },
    body: args === undefined ? undefined : JSON.stringify(args), signal: AbortSignal.timeout(14000) });
  const body = await r.text();
  return { status: r.status, value: body ? JSON.parse(body) : null };
}
const check = (expectation, message) => { if (!expectation) throw Error(message); };
const anonymous = await fetch(staging + '/rpc/list_all_feedback', { method: 'POST', body: '{}' });
check([401,403].includes(anonymous.status), 'Missing Cloud Run invocation protection');
const paths = [
  get('/works?select=*&order=sort.asc,created_at.asc'),
  get('/resources?select=*&order=sort.asc'),
  get('/site_content?select=key,value&order=key.asc'),
  rpc('list_all_feedback', {}),
  rpc('list_feedback', { p_service_key: 'geoweb' }),
  rpc('list_feedback_with_reaction', { p_service_key: 'all',p_voter_id: voter }),
  rpc('list_all_reviews', { p_voter_id: voter }),
  rpc('list_reviews', { p_service_key: 'geoweb',p_voter_id: voter }),
  rpc('list_career_timeline', {}),
];
for (const path of paths) {
  const [a,b] = await Promise.all([call(original,prodHeaders,path),call(staging,testHeaders,path)]);
  check(a.status === 200 && b.status === 200, path[1] + ' HTTP ' + a.status + '/' + b.status);
  let exact = true;
  try { assert.deepEqual(b.value,a.value); } catch { exact = false; }
  console.log(JSON.stringify({ route: path[1], exact, source: a.value.length, staging: b.value.length }));
}
const admin = await call(staging,testHeaders,rpc('admin_check',{ p_pw:'not-a-real-password-' + voter }));
check(admin.status === 200 && admin.value === false, 'Admin credential boundary failed');
const restricted = await call(staging,testHeaders,get('/feedback_votes?select=post_id&limit=1'));
check(restricted.status === 401 || restricted.status === 403 || (restricted.status === 200 && restricted.value.length === 0), 'Private votes leaked');
for (const type of ['feedback','review']) {
  const list = type === 'feedback' ? rpc('list_feedback_with_reaction',{p_service_key:'all',p_voter_id:voter}) : rpc('list_all_reviews',{p_voter_id:voter});
  const first = (await call(staging,testHeaders,list)).value[0];
  const toggle = rpc('toggle_' + type + '_like',{[type === 'feedback' ? 'p_post_id' : 'p_review_id']:first.id,p_voter_id:voter});
  let changed = false;
  try {
    const on = await call(staging,testHeaders,toggle);
    changed = on.status === 200 && on.value?.liked === true;
    check(changed && on.value.like_count === first.like_count+1, type + ' count increment failed');
    const refreshed = (await call(staging,testHeaders,list)).value.find(r=>r.id===first.id);
    check(refreshed.liked === true && refreshed.like_count === first.like_count+1, type + ' persistence failed');
  } finally {
    if (changed) {
      const off = await call(staging,testHeaders,toggle);
      check(off.status === 200 && off.value.liked === false && off.value.like_count === first.like_count,type + ' cleanup failed');
    }
  }
  console.log(type + ': staging count +1, new request retained it, rollback passed');
}
