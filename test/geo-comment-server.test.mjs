import {test} from 'node:test';import assert from 'node:assert/strict';
import {commentIdentity,rankKey} from '../server/geoweb-comments/identity.mjs';
import {validateIssueComment} from '../server/geoweb-comments/moderation.mjs';
import {sortIssueComments} from '../src/components/geoIssueCommentsApi.js';
test('Google comment author comes from verified server profile, not caller claims',()=>{const who=commentIdentity({uid:'u',name:'Google 이름',firebase:{sign_in_provider:'google.com'}},{name:'사칭 계정',school:'다른 학교'},{nickname:'우리별',school:'선택 학교',photo:''});assert.equal(who.author.name,'우리별');assert.equal(who.author.school,'선택 학교');assert.equal(who.author.kind,'google');assert.notEqual(who.actor,'u');});
test('browser comment requires a verified anonymous identity and explicit profile version',()=>{const decoded={uid:'anonymous',firebase:{sign_in_provider:'anonymous'}};assert.throws(()=>commentIdentity(decoded,{}));const input={kind:'browser',id:'a'.repeat(32),name:'구름고래',school:'검수 학교',photo:'javascript:alert(1)'};const a=commentIdentity(decoded,input);assert.equal(a.author.photo,'');assert.equal(a.author.school,'검수 학교');assert.notEqual(a.actor,commentIdentity(decoded,{...input,id:'b'.repeat(32)}).actor);assert.throws(()=>commentIdentity({uid:'u',firebase:{sign_in_provider:'custom'}},input));});
test('server moderation rejects obfuscation, personal contacts and markup',()=>{for(const text of ['씨 . 발','시1발','씨씨발','fuuuck','ㅅ\u200bㅂ','Ｆ Ｕ Ｃ Ｋ','010 1234 5678','name @ example.com','<script>alert(1)</script>'])assert.ok(validateIssueComment(text),text);assert.equal(validateIssueComment('나무를 지키는 방법을 함께 찾아보고 싶어요.'),'');});
test('popularity sorting has newest-first ties, chronological sort ignores likes',()=>{const rows=[{id:'a',likes:0,createdAt:100},{id:'b',likes:2,createdAt:90},{id:'c',likes:2,createdAt:110}];assert.deepEqual(sortIssueComments(rows,'popular').map(x=>x.id),['c','b','a']);assert.deepEqual(sortIssueComments(rows,'newest').map(x=>x.id),['c','a','b']);assert(rankKey(2,90)>rankKey(1,110));assert(rankKey(2,110)>rankKey(2,90));});
test('simultaneous anonymous likes share one visitor registration',async()=>{const oldFetch=globalThis.fetch;let registrations=0;globalThis.fetch=async url=>({ok:true,json:async()=>{if(String(url)==='/geoweb-comments.json')return {apiBase:'https://test.invalid'};registrations++;await new Promise(resolve=>setTimeout(resolve,5));return {token:'f'.repeat(64)};}});try{const {ensureCommentVisitor}=await import('../src/components/geoIssueCommentsApi.js?visitor-test');await Promise.all([ensureCommentVisitor(),ensureCommentVisitor(),ensureCommentVisitor()]);assert.equal(registrations,1);}finally{globalThis.fetch=oldFetch;}});
test('only the verified developer Google identity may delete comments',async()=>{const {canDeleteIssueComment}=await import('../server/geoweb-comments/identity.mjs');const uid='HfR0sV3bsBQ98I71IkNlxJ2R70z2';assert.equal(canDeleteIssueComment({uid,firebase:{sign_in_provider:'google.com'}}),true);for(const decoded of [null,{uid,firebase:{sign_in_provider:'anonymous'}},{uid:'other',firebase:{sign_in_provider:'google.com'}},{uid}])assert.equal(canDeleteIssueComment(decoded),false);});
test('deleting a comment removes its likes subtree as well',async()=>{const {createCommentStore}=await import('../server/geoweb-comments/store.mjs');const deleted=[];const db={collection:name=>({doc:issue=>({collection:items=>({doc:id=>`${name}/${issue}/${items}/${id}`})})}),recursiveDelete:async ref=>deleted.push(ref)};await createCommentStore(db).remove('issue','comment');assert.deepEqual(deleted,['geowebIssueComments/issue/items/comment']);});

test('dismissing review updates only an existing comment flag',async()=>{
 const {createCommentStore}=await import('../server/geoweb-comments/store.mjs');
 const updates=[];
 const db={collection:()=>({doc:()=>({collection:()=>({doc:id=>({update:async data=>{
  if(id==='missing')throw Object.assign(new Error('not found'),{code:5});
  updates.push({id,data});
 }})})})})};
 const store=createCommentStore(db);
 await store.dismissReview('issue','present');
 assert.deepEqual(updates,[{id:'present',data:{reviewDismissed:true}}]);
 await assert.rejects(store.dismissReview('issue','missing'),{status:404});
});
