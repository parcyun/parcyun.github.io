import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getAuth} from 'firebase-admin/auth';
import {validateIssueContext} from './context.mjs';
import {validateIssueComment} from './moderation.mjs';
import {commentIdentity,canDeleteIssueComment,publicComment} from './identity.mjs';
import {createCommentStore} from './store.mjs';
const preview=process.env.GEOWEB_COMMENT_PREVIEW==='1';
const app=initializeApp({credential:applicationDefault(),projectId:process.env.GOOGLE_CLOUD_PROJECT||'parcyun'}),db=getFirestore(app),auth=getAuth(app),store=createCommentStore(db);
let previewRows=[
 {issue:'am-sd-aid-pipeline',id:'11111111-1111-4111-8111-111111111111',author:{name:'예시 작성자',school:''},text:'물과 식량을 함께 도울 방법을 찾아보고 싶어요.',likes:2,createdAt:Date.now()},
 {issue:'am-jo-water-security',id:'22222222-2222-4222-8222-222222222222',author:{name:'예시 작성자',school:''},text:'로블록스 같이 할 사람?',likes:0,createdAt:Date.now()-60000}
];
const ids=new Set(JSON.parse(await readFile(new URL('./article-ids.json',import.meta.url))));
const articleContext=JSON.parse(await readFile(new URL('./article-context.json',import.meta.url)));
const origins=new Set(['https://parcyun.github.io','http://127.0.0.1:4186','http://localhost:4186']);const rates=new Map();
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
async function body(req){let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>120000)throw Object.assign(new Error('요청이 너무 커요.'),{status:413});}try{return JSON.parse(text||'{}');}catch{throw Object.assign(new Error('요청을 확인해 주세요.'),{status:400});}}
http.createServer(async(req,res)=>{try{
 const origin=req.headers.origin;if(origin&&!origins.has(origin))return json(res,403,{error:'허용되지 않은 접속 주소예요.'});if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type,X-Visitor-Token');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const url=new URL(req.url,'http://local');if(url.pathname==='/health')return json(res,200,{ok:true,storage:'firestore'});
 const address=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).slice(-100),now=Date.now();let rate=rates.get(address);if(!rate||now-rate.start>60000){rate={start:now,n:0};rates.set(address,rate);}if(req.method==='POST'&&++rate.n>600)return json(res,429,{error:'잠시 뒤 다시 이용해 주세요.'});if(rates.size>5000)for(const [key,value]of rates)if(now-value.start>60000)rates.delete(key);
 if(!preview&&url.pathname==='/api/visitors'&&req.method==='POST')return json(res,201,{token:await store.visitor()});
 if(url.pathname==='/api/admin/comments'&&req.method==='GET'){
  const token=req.headers.authorization?.replace(/^Bearer /,'');
  let decoded;
  try{decoded=await auth.verifyIdToken(token||'');}catch{return json(res,401,{error:'Google 로그인 상태를 확인해 주세요.'});}
  if(!canDeleteIssueComment(decoded))return json(res,403,{error:'댓글 관리 권한이 없어요.'});
  const rows=preview?previewRows:await store.listAll();
  const comments=rows.map(row=>({...row,reviewReason:row.reviewDismissed?'':(row.reviewReason||
   validateIssueComment(row.text)||validateIssueContext(row.text,articleContext[row.issue]))}));
  return json(res,200,{comments});
 }
 const match=url.pathname.match(/^\/api\/issues\/([a-z0-9-]+)\/comments(?:\/([a-f0-9-]{36})\/(like|delete|review-dismiss))?$/);const adminAction=match?.[3]==='delete'||match?.[3]==='review-dismiss';
 if(!match||(!ids.has(match[1])&&!(req.method==='POST'&&adminAction)))return json(res,404,{error:'문제를 찾지 못했어요.'});const issue=match[1];
 if(preview&&req.method==='GET'&&!match[2])return json(res,200,{comments:previewRows.filter(row=>row.issue===issue).map(row=>publicComment(row.id,row)),nextCursor:null});
 if(preview&&match[3]==='like')return json(res,400,{error:'로컬 미리보기에서는 좋아요를 사용할 수 없어요.'});
 if(req.method==='GET'&&!match[2]){const sort=url.searchParams.get('sort')==='newest'?'newest':'popular',cursor=url.searchParams.get('cursor');if(cursor&&!/^[a-f0-9-]{36}$/.test(cursor))return json(res,400,{error:'목록을 다시 불러와 주세요.'});return json(res,200,await store.list(issue,{sort,cursor,visitor:req.headers['x-visitor-token']}));}
 if(req.method!=='POST')return json(res,405,{error:'지원하지 않는 요청이에요.'});const input=await body(req);
 if(adminAction){
  let decoded;
  try{decoded=await auth.verifyIdToken(req.headers.authorization?.replace(/^Bearer /,'')||'');}
  catch{return json(res,401,{error:'계정 상태를 다시 확인해 주세요.'});}
  if(!canDeleteIssueComment(decoded))return json(res,403,{error:'댓글 관리 권한이 없어요.'});
  const id=match[2],dismiss=match[3]==='review-dismiss';
  if(preview){
   const row=previewRows.find(item=>item.issue===issue&&item.id===id);
   if(!row)return json(res,404,{error:'로컬 예시 댓글을 찾지 못했어요.'});
   if(dismiss)row.reviewDismissed=true;
   else previewRows=previewRows.filter(item=>item!==row);
  }else if(dismiss)await store.dismissReview(issue,id);
  else await store.remove(issue,id);
  return json(res,200,dismiss?{reviewDismissed:true}:{deleted:true});
 }
 if(match[2]){if(typeof input.active!=='boolean')return json(res,400,{error:'좋아요 상태를 확인해 주세요.'});return json(res,200,await store.like(issue,match[2],req.headers['x-visitor-token'],input.active));}
 const token=req.headers.authorization?.replace(/^Bearer /,'');
 if(!token)return json(res,401,{error:'로그인하거나 브라우저 프로필을 만들어 주세요.'});
 if(typeof input.text!=='string')return json(res,400,{error:'댓글을 확인해 주세요.'});
 const text=input.text.normalize('NFKC').trim();
 const error=validateIssueComment(text);
 if(error)return json(res,400,{error});
 const contextError=validateIssueContext(text,articleContext[issue]);
 if(contextError)return json(res,422,{error:contextError});
 if(!/^[a-f0-9-]{36}$/.test(input.requestId||''))return json(res,400,{error:'등록 요청을 다시 보내 주세요.'});
 let decoded;
 try{decoded=await auth.verifyIdToken(token);}
 catch{return json(res,401,{error:'계정 상태를 다시 확인해 주세요.'});}
 if(preview){
  const identity=commentIdentity(decoded,input.identity||{});
  let comment=previewRows.find(row=>row.issue===issue&&row.id===input.requestId);
  if(!comment){
   comment={issue,id:input.requestId,text,author:identity.author,createdAt:Date.now(),likes:0};
   previewRows.unshift(comment);
  }
  return json(res,201,{comment});
 }let profile={};if(decoded.firebase?.sign_in_provider==='google.com'){const snap=await db.doc('profiles/'+decoded.uid).get();profile=snap.data()||{};}const identity=commentIdentity(decoded,input.identity||{},profile);return json(res,201,{comment:await store.add(issue,identity,text,input.requestId)});
 }catch(error){console.error('comments-api',error.code||error.status||'error');json(res,error.status||500,{error:error.status?error.message:'잠시 뒤 다시 시도해 주세요.'});}
}).listen(Number(process.env.PORT||47822),preview?'127.0.0.1':'0.0.0.0',()=>console.log('GeoWeb comments API ready'));
