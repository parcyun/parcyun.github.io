let configPromise,visitorPromise,visitorMemory='';
const key='ps.geoweb-comment-visitor.v1';
function visitor(){try{return localStorage.getItem(key)||visitorMemory;}catch{return visitorMemory;}}
const config=()=>configPromise??=fetch('/geoweb-comments.json').then(async r=>{if(!r.ok)throw Error('댓글을 연결하지 못했어요.');return r.json();}).catch(error=>{configPromise=null;throw error;});
async function request(path,{body,idToken,signal}={}){const localPreview=import.meta.env?.DEV&&import.meta.env.PUBLIC_GEOWEB_COMMENT_PREVIEW==='1'
 &&(path==='/api/admin/comments'||path.startsWith('/api/issues/'));
const apiBase=localPreview?'http://127.0.0.1:47822':(await config()).apiBase,headers={};const token=visitor();if(token)headers['X-Visitor-Token']=token;if(idToken)headers.Authorization='Bearer '+idToken;if(body)headers['Content-Type']='application/json';const response=await fetch(apiBase+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal});const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'잠시 뒤 다시 시도해 주세요.'),{status:response.status});return data;}
export async function ensureCommentVisitor(){
 if(visitor())return;
 if(!visitorPromise){
  const create=async()=>{if(visitor())return;const {token}=await request('/api/visitors',{body:{}});visitorMemory=token;try{localStorage.setItem(key,token);}catch{}};
  visitorPromise=(typeof navigator!=='undefined'&&navigator.locks?navigator.locks.request(key,create):create()).finally(()=>{visitorPromise=null;});
 }
 return visitorPromise;
}
export const listIssueComments=(issue,sort,cursor,signal)=>request(`/api/issues/${issue}/comments?sort=${sort}${cursor?'&cursor='+encodeURIComponent(cursor):''}`,{signal});
export async function postIssueComment(issue,text,requestId){const identity=await window.psGameCommentCredentials?.();if(!identity?.idToken)throw Error('로그인하거나 브라우저 프로필을 만들어 주세요.');return request(`/api/issues/${issue}/comments`,{body:{text,requestId,identity},idToken:identity.idToken});}
export async function likeIssueComment(issue,id,active){if(import.meta.env?.DEV&&import.meta.env.PUBLIC_GEOWEB_COMMENT_PREVIEW==='1')throw Error('로컬 미리보기에서는 좋아요를 사용할 수 없어요.');await ensureCommentVisitor();return request(`/api/issues/${issue}/comments/${id}/like`,{body:{active}});}
export const sortIssueComments=(rows,sort)=>[...rows].sort((a,b)=>(sort==='popular'?b.likes-a.likes:0)||b.createdAt-a.createdAt||b.id.localeCompare(a.id));

export async function deleteIssueComment(issue,id){const identity=await window.psGameCommentCredentials?.();if(!identity?.idToken)throw Error('계정 상태를 확인해 주세요.');return request(`/api/issues/${issue}/comments/${id}/delete`,{body:{},idToken:identity.idToken});}


export const isIssueCommentAdmin=identity=>identity?.kind==='google'&&identity.id==='HfR0sV3bsBQ98I71IkNlxJ2R70z2';

export async function listAllIssueComments(signal){
 const credentials=await window.psGameCommentCredentials?.();
 if(!isIssueCommentAdmin(credentials)||!credentials.idToken)throw Error('Dexter 계정으로 로그인해 주세요.');
 return request('/api/admin/comments',{idToken:credentials.idToken,signal});
}

export async function dismissIssueCommentReview(issue,id){
 const credentials=await window.psGameCommentCredentials?.();
 if(!isIssueCommentAdmin(credentials)||!credentials.idToken)throw Error('Dexter 계정으로 로그인해 주세요.');
 return request(`/api/issues/${issue}/comments/${id}/review-dismiss`,{body:{},idToken:credentials.idToken});
}
