import {useEffect,useRef,useState} from 'react';
import {deleteIssueComment,dismissIssueCommentReview,isIssueCommentAdmin,listAllIssueComments} from './geoIssueCommentsApi.js';

import {validateIssueComment} from './geoIssueComments.js';

const dateFormat=new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'});

export default function GeoIssueCommentAdmin({articles}){
 const [allowed,setAllowed]=useState(()=>isIssueCommentAdmin(globalThis.window?.psGameCommentIdentity?.()));
 useEffect(()=>{
  const update=()=>setAllowed(isIssueCommentAdmin(globalThis.window?.psGameCommentIdentity?.()));
  window.addEventListener('ps-game-account-updated',update);
  update();
  return()=>window.removeEventListener('ps-game-account-updated',update);
 },[]);
 return allowed?<AdminDialog articles={articles}/>:null;
}

function AdminDialog({articles}){
 const dialog=useRef(null),request=useRef(null);
 const [rows,setRows]=useState(null),[message,setMessage]=useState('');
 const [busy,setBusy]=useState(false),[query,setQuery]=useState('');
 const [pending,setPending]=useState(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 const titles=new Map(articles.map(article=>[article.id,article.title]));
 const title=row=>titles.get(row.issue)||row.issue;
 const visible=rows?.filter(row=>[title(row),row.text,row.author.name,row.author.school]
  .some(value=>value?.toLowerCase().includes(query.trim().toLowerCase())));
 const candidates=rows?.flatMap(row=>{
  if(row.reviewDismissed)return [];
  const reason=row.reviewReason||validateIssueComment(row.text);
  return reason?[{row,reason}]:[];
 });
 function renderRow(row,reason){
  const confirming=pending?.row===row&&pending.inReview===!!reason;
  return <li key={row.issue+'/'+row.id}>
   <strong>{title(row)}</strong>
   <p>{row.text}</p>
   <small>{row.author.name}{row.author.school&&` · ${row.author.school}`} · {dateFormat.format(row.createdAt)} · 좋아요 {row.likes}</small>
   {reason&&<small className="geo-comment-review-reason">{reason}</small>}
   <div className="geo-comment-row-actions">
    <button type="button" disabled={busy||!!pending&&!confirming} onClick={()=>confirming?remove(row):setPending({row,inReview:!!reason})}>
     {confirming?'삭제 확인':'댓글 삭제'}
    </button>
    {reason&&!confirming&&<button type="button" disabled={busy||!!pending} onClick={()=>dismissReview(row)}>검토 제외</button>}
    {confirming&&<button type="button" disabled={busy} onClick={event=>{
     event.currentTarget.previousElementSibling?.focus();
     setPending(null);
    }}>취소</button>}
   </div>
  </li>;
 }
 async function load(){
  request.current?.abort();
  const controller=new AbortController();
  request.current=controller;
  setBusy(true);
  setPending(null);
  setMessage('');
  try{
   const data=await listAllIssueComments(controller.signal);
   if(!controller.signal.aborted)setRows(data.comments);
  }catch(error){
   if(!controller.signal.aborted)setMessage(error.message);
  }finally{
   if(!controller.signal.aborted)setBusy(false);
  }
 }
 async function dismissReview(row){
  setBusy(true);
  setMessage('');
  try{
   await dismissIssueCommentReview(row.issue,row.id);
   setRows(current=>current.map(comment=>comment===row?{...comment,reviewDismissed:true}:comment));
   setMessage('삭제 검토 목록에서 제외했어요.');
  }catch(error){setMessage(error.message);}
  finally{setBusy(false);}
 }
 async function remove(row){
  setBusy(true);
  setMessage('');
  try{
   await deleteIssueComment(row.issue,row.id);
   setRows(current=>current.filter(comment=>comment.issue!==row.issue||comment.id!==row.id));
   setPending(null);
   setMessage('댓글을 삭제했어요.');
  }catch(error){setMessage(error.message);}
  finally{setBusy(false);}
 }
 return <>
  <button type="button" className="geo-comment-admin-trigger" onClick={()=>{dialog.current.showModal();void load();}}>댓글 관리</button>
  <dialog ref={dialog} className="geo-comment-admin" aria-labelledby="geo-comment-admin-title" onCancel={event=>{if(busy||pending){event.preventDefault();if(!busy)setPending(null);}}} onClose={()=>{request.current?.abort();setPending(null);setRows(null);setQuery('');}}>
   <header><h2 id="geo-comment-admin-title">지구촌 문제 댓글 관리</h2><button type="button" disabled={busy} onClick={()=>dialog.current.close()}>닫기</button></header>
   <section className="geo-comment-review" aria-labelledby="geo-comment-review-title">
    <h3 id="geo-comment-review-title">삭제 검토 댓글 {candidates&&<span>{candidates.length}개</span>}</h3>
    {candidates?.length===0&&<p>검토할 댓글이 없어요.</p>}
    {!!candidates?.length&&<ul aria-labelledby="geo-comment-review-title">{candidates.map(({row,reason})=>renderRow(row,reason))}</ul>}
   </section>
   <div className="geo-comment-admin-tools">
    <input type="search" aria-label="댓글 검색" placeholder="문제 제목, 작성자, 댓글 검색" value={query} onChange={event=>{setQuery(event.target.value);if(!busy)setPending(null);}}/>
    <button type="button" disabled={busy} onClick={load}>새로고침</button>
   </div>
   <div className="geo-comment-admin-summary">
    <span role="status">{busy?'처리 중… ':''}{message}{rows&&` 전체 ${rows.length}개${query.trim()?` · 검색 결과 ${visible.length}개`:''}`}</span>
    {import.meta.env.DEV&&import.meta.env.PUBLIC_GEOWEB_COMMENT_PREVIEW==='1'&&<span>예시 댓글</span>}
   </div>
   {visible?.length===0&&<p>{rows.length?'검색 결과가 없어요.':'작성된 댓글이 없어요.'}</p>}
   <ul aria-label="전체 댓글">{visible?.map(row=>renderRow(row))}</ul>
   <footer>Designed by parcyun studio · <a href="https://www.instagram.com/parcyun" target="_blank" rel="noreferrer">@parcyun</a></footer>
  </dialog>
 </>;
}
