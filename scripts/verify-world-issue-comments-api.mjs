import assert from 'node:assert/strict';import {randomUUID,createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import fs from 'node:fs/promises';
const api=process.env.COMMENTS_API_BASE||'https://geoweb-comments-1093702239224.asia-northeast3.run.app';
const key=(await fs.readFile(new URL('../public/game-account.js',import.meta.url),'utf8')).match(/apiKey: '([^']+)'/)[1];const issue='am-sd-aid-pipeline';const accounts=[],visitors=[],ids=[];const hash=x=>createHash('sha256').update(x).digest('hex');let checks=0;
async function request(path,{body,token,visitor}={}){const r=await fetch(api+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(visitor?{'X-Visitor-Token':visitor}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
async function account(name){const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})});const data=await r.json();assert(r.ok,'Firebase test identity failed');const value={uid:data.localId,token:data.idToken,name,id:randomUUID().replaceAll('-','')};accounts.push(value);return value;}
try{
 const a=await account('검수구름'),b=await account('검수바다');
 for(const who of [a,b]){const id=randomUUID();ids.push(id);const r=await request(`/api/issues/${issue}/comments`,{token:who.token,body:{requestId:id,text:`[기능 검수] ${who.name}: 물을 아끼는 방법을 함께 찾아봐요.`,identity:{kind:'browser',id:who.id,name:who.name,school:'검수용 학교',photo:''}}});assert.equal(r.status,201,JSON.stringify(r.data));assert.equal(r.data.comment.author.school,'검수용 학교');checks++;}
 for(const token of [null,a.token]){const denied=await request(`/api/issues/${issue}/comments/${ids[0]}/delete`,{token,body:{}});assert.equal(denied.status,token?403:401);checks++;}const retained=await request(`/api/issues/${issue}/comments?sort=newest`);assert(retained.data.comments.some(x=>x.id===ids[0]));checks++;
 const direct=await fetch(`https://firestore.googleapis.com/v1/projects/parcyun/databases/(default)/documents/geowebIssueComments/${issue}/items?documentId=${randomUUID()}`,{method:'POST',headers:{Authorization:'Bearer '+a.token,'Content-Type':'application/json'},body:JSON.stringify({fields:{text:{stringValue:'필터 우회 검수'}}})});assert.equal(direct.status,403,'Direct browser database writes must be denied');checks++;
 const blocked=await request(`/api/issues/${issue}/comments`,{token:a.token,body:{requestId:randomUUID(),text:'씨 . 발',identity:{kind:'browser',id:a.id,name:a.name}}});assert.equal(blocked.status,400);checks++;
 const unauth=await request(`/api/issues/${issue}/comments`,{body:{requestId:randomUUID(),text:'계정 없는 댓글',identity:{kind:'browser',id:a.id,name:a.name}}});assert.equal(unauth.status,401);checks++;
 for(let i=0;i<2;i++){const r=await request('/api/visitors',{body:{}});assert.equal(r.status,201);visitors.push(r.data.token);}
 const likes=await Promise.all([0,0,1].map(i=>request(`/api/issues/${issue}/comments/${ids[0]}/like`,{visitor:visitors[i],body:{active:true}})));likes.forEach(r=>assert.equal(r.status,200));checks++;
 const popular=await request(`/api/issues/${issue}/comments?sort=popular`);const row=popular.data.comments.find(x=>x.id===ids[0]);assert.equal(row.likes,2);assert(popular.data.comments.findIndex(x=>x.id===ids[0])<popular.data.comments.findIndex(x=>x.id===ids[1]));checks++;
 const latest=await request(`/api/issues/${issue}/comments?sort=newest`);assert(latest.data.comments.findIndex(x=>x.id===ids[1])<latest.data.comments.findIndex(x=>x.id===ids[0]));checks++;
 const owned=await request(`/api/issues/${issue}/comments?sort=popular`,{visitor:visitors[0]});assert.equal(owned.data.comments.find(x=>x.id===ids[0]).liked,true);checks++;
 const cancel=await request(`/api/issues/${issue}/comments/${ids[0]}/like`,{visitor:visitors[0],body:{active:false}});assert.equal(cancel.data.likes,1);checks++;
 console.log(JSON.stringify({checks,passed:true,sharedAcrossAnonymousRequests:true,serverFiltering:true,anonymousLikes:true}));
}finally{
 const access=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim();const root='https://firestore.googleapis.com/v1/projects/parcyun/databases/(default)/documents/';
 const remove=async path=>{const r=await fetch(root+path,{method:'DELETE',headers:{Authorization:'Bearer '+access}});assert(r.ok||r.status===404,'Test cleanup failed: '+path);};
 for(const id of ids){for(const visitor of visitors)await remove(`geowebIssueComments/${issue}/items/${id}/likes/${hash(visitor)}`);await remove(`geowebIssueComments/${issue}/items/${id}`);}
 for(const visitor of visitors)await remove('geowebIssueVisitors/'+hash(visitor));for(const who of accounts){await remove('geowebIssuePostingLimits/'+hash(who.uid));await fetch('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:who.token})});}
 console.log('Only generated test comments, likes and identities were cleaned up.');
}
