import {useEffect,useRef,useState} from 'react';
import {deleteIssueComment,isIssueCommentAdmin,listAllIssueComments} from './geoIssueCommentsApi.js';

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
 async function load(){
  request.current?.abort();
  const controller=new AbortController();
  request.current=controller;
  setBusy(true);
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
 async function remove(){
  setBusy(true);
  setMessage('');
  try{
   await deleteIssueComment(pending.issue,pending.id);
   setRows(current=>current.filter(row=>row.issue!==pending.issue||row.id!==pending.id));
   setPending(null);
   setMessage('댓글을 삭제했어요.');
  }catch(error){setMessage(error.message);}
  finally{setBusy(false);}
 }
 return <>
  <button type="button" className="geo-comment-admin-trigger" onClick={()=>{dialog.current.showModal();void load();}}>댓글 관리</button>
  <dialog ref={dialog} className="geo-comment-admin" aria-labelledby="geo-comment-admin-title" onCancel={event=>{if(busy)event.preventDefault();}} onClose={()=>{request.current?.abort();setPending(null);setRows(null);setQuery('');}}>
   <header><h2 id="geo-comment-admin-title">지구촌 문제 댓글 관리</h2><button type="button" disabled={busy} onClick={()=>dialog.current.close()}>닫기</button></header>
   <div className="geo-comment-admin-tools">
    <input type="search" aria-label="댓글 검색" placeholder="문제 제목, 작성자, 댓글 검색" value={query} onChange={event=>setQuery(event.target.value)}/>
    <button type="button" disabled={busy} onClick={load}>새로고침</button>
   </div>
   <div className="geo-comment-admin-summary">
    <span role="status">{busy?'처리 중… ':''}{message}{rows&&` 전체 ${rows.length}개${query.trim()?` · 검색 결과 ${visible.length}개`:''}`}</span>
    {import.meta.env.DEV&&import.meta.env.PUBLIC_GEOWEB_COMMENT_PREVIEW==='1'&&<span>예시 댓글</span>}
   </div>
   {pending&&<div className="geo-comment-admin-confirm">
    <p>이 댓글과 좋아요를 삭제할까요?</p><blockquote>{pending.text}</blockquote>
    <button type="button" disabled={busy} onClick={()=>setPending(null)}>취소</button>{' '}
    <button type="button" disabled={busy} onClick={remove}>삭제 확인</button>
   </div>}
   {visible?.length===0&&<p>{rows.length?'검색 결과가 없어요.':'작성된 댓글이 없어요.'}</p>}
   <ul aria-label="전체 댓글">{visible?.map(row=><li key={row.issue+'/'+row.id}>
    <strong>{title(row)}</strong>
    <p>{row.text}</p>
    <small>{row.author.name}{row.author.school&&` · ${row.author.school}`} · {dateFormat.format(row.createdAt)} · 좋아요 {row.likes}</small>
    <button type="button" disabled={busy||!!pending} onClick={()=>setPending(row)}>댓글 삭제</button>
   </li>)}</ul>
   <footer>Designed by parcyun studio · <a href="https://www.instagram.com/parcyun" target="_blank" rel="noreferrer">@parcyun</a></footer>
  </dialog>
 </>;
}
