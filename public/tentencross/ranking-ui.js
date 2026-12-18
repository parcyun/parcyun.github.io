import {createRankingShell,formatGameTime} from '/game-panels.js';
import {compareRankingEfficiency,rankingAffiliation} from '/spell-leaderboard.js';

const feedbackStyle=document.createElement('link');feedbackStyle.rel='stylesheet';feedbackStyle.href='/record-feedback.css?v=20261208-public-rank';document.head.append(feedbackStyle);
const feedbackReady=Promise.all(['/game-sfx.js?v=20261208-tenten','/record-feedback.js?v=20261118-2'].map(src=>new Promise(resolve=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=resolve;document.head.append(script);})));
const awardsKey='ps:tenten-cross:record-awards:v1';
const recordsKey='ps:tenten-cross:local-records:v1';
const modes=[['instant','Cross Check'],['submit','Super Summit']];
const contents={ko:[['korean','우리말풀이'],['subject','교과목 내용'],['english','영어말풀이']],en:[['korean','Korean words'],['subject','School subjects'],['english','English words']]};
const levels={ko:[['easy','초급'],['med','중급'],['hard','고급'],['challenge','도전'],['expert','전문가']],en:[['easy','Beginner'],['med','Intermediate'],['hard','Advanced'],['challenge','Challenge'],['expert','Expert']]};
const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};

// Public rows come only from the ranking API. Local records remain personal history.
// Size is deliberately absent: all four sizes compete by score/time.
export function openTenTenRanking({initialConfig={},records=[],lang='ko'}={}){
 const en=lang==='en',locale=en?'en':'ko';
 const selected={mode:modes.some(([id])=>id===initialConfig.mode)?initialConfig.mode:'instant',content:contents[locale].some(([id])=>id===initialConfig.content)?initialConfig.content:'korean',level:levels[locale].some(([id])=>id===initialConfig.level)?initialConfig.level:'easy'};
 const shell=createRankingShell({title:en?'All player rankings':'전체 플레이어 랭킹',note:en?'Score per minute · All board sizes · Top 100':'분당 점수 순 · 모든 크기 통합 · 상위 100개 기록',lang});
 shell.dialog.classList.add('tenten-ranking');
 let cancelAward,renderGeneration=0,sending=false,pendingRecord,highlightId,ownIds=new Set();
 const scroll=shell.dialog.querySelector('.ranking-scroll'),close=shell.dialog.querySelector('.ranking-close');
 scroll.setAttribute('aria-label',en?'Ranking list':'랭킹 목록');
 shell.dialog.querySelector('.ps-panel-kicker').textContent='TENTEN CROSS / RANKING';
 const actions=el('div','ranking-header-actions'),reload=el('button','ranking-refresh'),more=el('button','ranking-more');
 reload.type=more.type='button';
 reload.title=en?'Refresh rankings':'기록 새로고침';
 reload.setAttribute('aria-label',reload.title);
 reload.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/></svg>';
 close.before(actions);actions.append(reload,close);
 reload.onclick=()=>render();
 scroll.append(more);
 const pageSize=20;
 let publicRows=[],visible=0,rank=1;
 more.onclick=()=>appendRows(visible+pageSize);
 const apiOrigin=String(window.TENTEN_API_ORIGIN||'').replace(/\/$/,'');
 const metricLabel=()=>selected.mode==='submit'?(en?'Attempts':'제출 횟수'):(en?'Max combo':'최대 콤보');
 const metric=r=>selected.mode==='submit'?r.attempts:r.maxCombo;
 const duration=r=>(en?'Time ':'소요 ')+formatGameTime(r.elapsedMs);
 const pending=el('section','ranking-pending'),pendingCopy=el('div',''),pendingKicker=el('small','','NEW RECORD · 미제출'),pendingScore=el('strong',''),pendingConsent=el('span',''),submit=el('button','act primary',en?'Submit record':'기록 제출'),pendingNotice=el('small','ranking-pending-notice');
 submit.type='button';pendingNotice.setAttribute('role','status');pendingCopy.append(pendingKicker,pendingScore,pendingConsent);pending.append(pendingCopy,submit,pendingNotice);shell.mine.before(pending);
 const matching=r=>r.mode===selected.mode&&r.content===selected.content&&r.level===selected.level&&Number.isFinite(r.score)&&r.score>=0&&Number.isFinite(r.elapsedMs)&&r.elapsedMs>0;
 // Older receipts have no deadline. A round cannot outlive its room.
 const expired=r=>Date.now()>=(r.receipt?.expiresAt??(r.publicRecordId===r.receipt?.id&&r.publicRecordId?r.playedAt+7200000:Infinity));
 const localRows=()=>{const source=typeof records==='function'?records():records;return(Array.isArray(source)?source:[]).map(normalized).filter(matching).sort(compareRankingEfficiency);};
 async function request(path,options){const response=await fetch(apiOrigin+path,options);let data;try{data=await response.json();}catch{throw Error(en?'Could not load ranking data.':'랭킹 응답을 확인하지 못했어요.');}if(!response.ok)throw Error(data.error||data.message||(en?'Ranking request failed.':'랭킹 요청에 실패했어요.'));return data;}
 submit.onclick=async()=>{if(sending||!pendingRecord?.receipt)return;const record=pendingRecord;
  if(expired(record)){pendingNotice.textContent=en?'Submission expired.':'제출 기한이 지났어요.';render();return;}
  const improved=!localRows().some(r=>r.profileId===record.profileId&&r.submitted&&compareRankingEfficiency(r,record)<=0);
  sending=true;submit.textContent=en?'Submitting…':'제출 중…';submit.disabled=true;reload.disabled=true;filters.querySelectorAll('button').forEach(b=>b.disabled=true);pendingNotice.textContent=en?'Submitting…':'제출 중…';try{const result=await request('/api/rankings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receiptId:record.receipt.id,token:record.receipt.token,consent:true,...(record.school?{school:record.school}:{})})});if(!result.record?.id||!(result.rank===null||Number.isFinite(result.rank)))throw Error(en?'Could not confirm submission.':'제출 결과를 확인하지 못했어요.');const update={...(result.record.school?{school:result.record.school}:{}),submitted:true,publicRecordId:result.record.id,submittedRank:result.rank,submittedAt:Date.now()};
  const source=typeof records==='function'?records():records;const original=Array.isArray(source)?source.find(r=>r.id===record.id):null;if(original)Object.assign(original,update);
  try{const awards=JSON.parse(localStorage.getItem(awardsKey)||'{}');delete awards[record.id];localStorage.setItem(awardsKey,JSON.stringify(awards));}catch{}
  try{const saved=JSON.parse(localStorage.getItem(recordsKey)||'[]');if(Array.isArray(saved)){const entry=saved.find(r=>r.id===record.id);if(entry)Object.assign(entry,update);localStorage.setItem(recordsKey,JSON.stringify(saved));}}catch{}highlightId=result.record.id;
  submit.textContent=en?'Submitted':'제출 완료';
  pendingNotice.textContent=en?'Record submitted.':'기록을 제출했어요.';
  const focused=pending.contains(document.activeElement)||document.activeElement===document.body;
  pending.classList.add('is-merging');mine.classList.add('is-receiving');
  await new Promise(resolve=>setTimeout(resolve,360));
  pending.classList.remove('is-merging');mine.classList.remove('is-receiving');
  sending=false;pendingNotice.textContent='';
  window.dispatchEvent(new Event('tenten-records-updated'));
  if(!shell.dialog.open)return;
  if(focused)mine.focus({preventScroll:true});
  if(improved&&ownIds.has(result.record.id))feedbackReady.then(()=>{
   if(shell.dialog.open&&ownIds.has(result.record.id))cancelAward=window.psRecordFeedback?.celebrate(shell.dialog,badge);
  });
 }catch(error){submit.textContent=en?'Submit record':'기록 제출';pendingNotice.textContent=error.message;sending=false;submit.disabled=false;reload.disabled=false;filters.querySelectorAll('button').forEach(b=>b.disabled=false);}};
 const mine=shell.mine;mine.classList.add('ps-best-record');mine.tabIndex=-1;
 const label=el('div','ps-best-record-label'),kicker=el('span','ranking-mine-kicker','MY BEST RECORD'),title=el('h3','ranking-mine-title'),badge=el('span','gg-ranking-renewed',en?'NEW!':'경신!'),player=el('p','');label.append(kicker,title,badge,player);
 const lastBox=el('section','ps-last-ranking'),info=el('p','ranking-mine-info ps-best-record-score');mine.replaceChildren(label,lastBox,info);
 shell.dialog.addEventListener('close',()=>{renderGeneration++;cancelAward?.();});
 const filters=shell.dialog.querySelector('.ranking-filters');
 const groups=[{id:'mode',title:en?'Game mode':'게임 종류',options:modes},{id:'content',title:en?'Clue content':'문제 내용',options:contents[locale]},{id:'level',title:en?'Difficulty':'난이도',options:levels[locale]}];
 for(const group of groups){
  const section=el('section','tenten-rank-group'),heading=el('h3','',group.title),buttons=el('div','tenten-rank-options');
  buttons.setAttribute('role','group');buttons.setAttribute('aria-label',group.title);
  for(const[value,label]of group.options){const button=el('button','',label);button.type='button';button.dataset.filter=group.id;button.dataset.value=value;button.onclick=()=>{if(selected[group.id]===value)return;selected[group.id]=value;pendingNotice.textContent='';render();};buttons.append(button);}
  section.append(heading,buttons);filters.append(section);
 }
 function normalized(record){const key=String(record.key||'').split(':');return{...record,mode:record.mode||key[0],level:record.level||record.diff||key[1],content:record.content||key[3]};}
 function message(text,retry=false){
  shell.tbody.replaceChildren();more.hidden=true;
  const cell=shell.tbody.insertRow().insertCell();
  cell.colSpan=7;cell.className='tenten-rank-empty';cell.textContent=text;
  cell.setAttribute('role',retry?'alert':'status');
  if(retry){
   const button=el('button','ranking-retry',en?'Try again':'다시 시도');
   button.type='button';button.onclick=()=>render();cell.append(button);
  }
 }
 const playedFormat=new Intl.DateTimeFormat(en?'en-GB':'ko-KR',{year:'2-digit',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
 function appendRows(limit){
  const headers=Array.from(shell.dialog.querySelectorAll('th'),th=>th.textContent);
  const start=visible;
  for(;visible<Math.min(limit,publicRows.length);visible++){
   const record=publicRows[visible];
   if(!visible||compareRankingEfficiency(record,publicRows[visible-1])!==0)rank=visible+1;
   const row=shell.tbody.insertRow();
   if(ownIds.has(record.id))row.classList.add('tenten-own-row');
   if(record.id===highlightId)row.classList.add('ps-submitted-row');
   const metric=selected.mode==='submit'?record.attempts:record.maxCombo;
   const values=[rank,record.nickname||(en?'Player':'플레이어'),Math.round(record.score*60000/record.elapsedMs).toLocaleString(),metric??'—',record.score.toLocaleString(),formatGameTime(record.elapsedMs),Number.isFinite(record.playedAt)?playedFormat.format(record.playedAt):'—'];
   values.forEach((value,index)=>{const cell=row.insertCell();cell.textContent=value;cell.dataset.label=headers[index];
    if(index===1){
     if(ownIds.has(record.id))cell.append(el('small','ranking-me',en?'Me':'나'));
     cell.append(el('small','ranking-affiliation',rankingAffiliation(record)));
    }});
  }
  more.hidden=visible>=publicRows.length;
  more.textContent=(en?'Show more':'더 보기')+' ('+visible+' / '+publicRows.length+')';
  if(start){const first=shell.tbody.rows[start];first.tabIndex=-1;first.focus({preventScroll:true});}
 }
 async function render(){
  const generation=++renderGeneration;
  reload.disabled=true;scroll.setAttribute('aria-busy','true');
  filters.querySelectorAll('button').forEach(b=>b.disabled=sending);
  for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(selected[button.dataset.filter]===button.dataset.value));
  const rows=localRows();
  const head=shell.dialog.querySelector('thead tr');head.replaceChildren();
  for(const text of en?['Rank','Player','Score/min',selected.mode==='submit'?'Attempts':'Max combo','Score','Time','Played']:['순위','플레이어','분당 점수',selected.mode==='submit'?'제출 횟수':'최대 콤보','점수','소요 시간','플레이 일시'])head.append(el('th','',text));
  cancelAward?.();badge.classList.remove('is-renewed');
  const identity=window.psGameCommentIdentity?.(),owner=identity?.id||'browser';
  const personal=rows.filter(r=>(r.profileId||'browser')===owner),best=personal[0],last=[...personal].sort((a,b)=>b.playedAt-a.playedAt)[0];
  ownIds=new Set(personal.filter(r=>r.submitted&&r.publicRecordId).map(r=>r.publicRecordId));
  pendingRecord=personal.find(r=>!r.submitted&&!expired(r)&&typeof r.receipt?.id==='string'&&typeof r.receipt?.token==='string');
  // Only disclose the school shown in this submission prompt.
  if(pendingRecord)pendingRecord.school=typeof identity?.school==='string'?identity.school.trim():'';
  if(!pendingRecord&&!pendingNotice.textContent&&personal.some(r=>!r.submitted&&r.receipt&&expired(r))){
   pendingNotice.textContent=en?'Submission expired. Your local record is saved.':'제출 기한이 지나 이 기기에만 기록이 남아요.';
  }
  pending.hidden=!pendingRecord&&!pendingNotice.textContent&&!personal.some(r=>!r.submitted&&!r.receipt);
  pending.classList.toggle('is-idle',!pendingRecord);
  pendingKicker.textContent=en?'NEW RECORD · NOT SUBMITTED':'NEW RECORD · 미제출';
  submit.textContent=en?'Submit record':'기록 제출';
  submit.disabled=sending||!pendingRecord;
  pendingCopy.hidden=!pendingRecord&&!!pendingNotice.textContent;
  pendingKicker.hidden=pendingScore.hidden=!pendingRecord;
  pendingScore.textContent=pendingRecord?pendingRecord.score.toLocaleString()+(en?' pts · ':'점 · ')+formatGameTime(pendingRecord.elapsedMs):'';
  pendingConsent.textContent=pendingRecord?(en?`Submitting publishes ${pendingRecord.nickname||'your nickname'}${pendingRecord.school?', '+pendingRecord.school:''}, score and time.`:`제출하면 ${pendingRecord.nickname||'별명'}${pendingRecord.school?'·'+pendingRecord.school:''}·점수·소요 시간이 공개됩니다.`):(en?'Older local records without server verification cannot be submitted.':'서버 검증이 없는 이전 로컬 기록은 공개 제출할 수 없어요.');
  title.textContent=[modes.find(([v])=>v===selected.mode)[1],contents[locale].find(([v])=>v===selected.content)[1],levels[locale].find(([v])=>v===selected.level)[1]].join(' · ');
  if(pendingRecord)pendingScore.append(el('small','ranking-setting',title.textContent));
  player.textContent=[identity?.name||best?.nickname||(en?'This browser':'이 브라우저'),best?.school||identity?.school].filter(Boolean).join(' · ');info.replaceChildren();lastBox.replaceChildren();lastBox.hidden=!last;
  mine.classList.toggle('is-empty',!best);
  const recent=personal.filter(r=>r.submitted).sort((a,b)=>b.submittedAt-a.submittedAt)[0]||last;
  lastBox.hidden=!recent||!!pendingRecord;
  if(recent){
   const caption=recent.submitted?(en?'LAST SUBMISSION':'LAST RECORD · 마지막 제출 기록'):(en?'LAST LOCAL RECORD':'LAST RECORD · 최근 로컬 기록');
   lastBox.append(el('small','',caption),el('strong','',recent.score.toLocaleString()+(en?' pts':'점')),el('span','',duration(recent)));
   if(recent.submitted&&Number.isFinite(recent.submittedRank))lastBox.append(el('span','',en?'Rank at submission: '+recent.submittedRank:'제출 당시 '+recent.submittedRank+'위'));
  }
  function showBest(record,position){
   info.replaceChildren(el('strong','',position?(en?'#'+position:position+'위'):(en?'LOCAL BEST':'로컬 최고')),
    el('span','',metricLabel()+' '+(metric(record)??'—')),el('b','',record.score.toLocaleString()+(en?' pts':'점')),el('span','',duration(record)));
   if(position)player.textContent=[record.nickname,rankingAffiliation(record),playedFormat.format(record.playedAt)].join(' · ');
  }
  if(best){showBest(best);
   let awards={};try{awards=JSON.parse(localStorage.getItem(awardsKey)||'{}');}catch{}
   if(!best.receipt&&awards[best.id])feedbackReady.then(()=>{if(!shell.dialog.open||generation!==renderGeneration)return;try{const data=JSON.parse(localStorage.getItem(awardsKey)||'{}');if(!data[best.id])return;delete data[best.id];localStorage.setItem(awardsKey,JSON.stringify(data));}catch{}cancelAward=window.psRecordFeedback?.celebrate(shell.dialog,badge);});
  }else info.textContent=en?'Complete a round to set your first record.':'라운드를 완성하면 내 최고 기록이 표시돼요.';
  message(en?'Loading public rankings…':'공개 랭킹을 불러오는 중…');
  scroll.scrollTop=0;
  try{
   const data=await request('/api/rankings?'+new URLSearchParams(selected));
   if(generation!==renderGeneration||!shell.dialog.open)return;
   if(!Array.isArray(data.rows))throw Error();
   publicRows=data.rows.filter(matching).sort(compareRankingEfficiency);
   if(!publicRows.length){message(en?'No submitted records yet.':'선택한 설정으로 제출된 기록이 아직 없어요.');return;}
   const mineIndex=publicRows.findIndex(row=>ownIds.has(row.id));
   if(mineIndex>=0){
    const entry=publicRows[mineIndex];
    showBest(entry,publicRows.findIndex(row=>compareRankingEfficiency(row,entry)===0)+1);
   }
   shell.tbody.replaceChildren();visible=0;
   const target=publicRows.findIndex(row=>row.id===highlightId);
   appendRows(Math.max(pageSize,target+1));
   if(target>=0)shell.tbody.rows[target].scrollIntoView({block:'center'});
   highlightId=undefined;
  }catch{
   if(generation===renderGeneration&&shell.dialog.open)message(en?'Could not load public rankings.':'공개 랭킹을 불러오지 못했어요.',true);
  }finally{
   if(generation===renderGeneration){reload.disabled=sending;scroll.setAttribute('aria-busy','false');}
  }
 }

 const refresh=event=>{
  if(sending||!shell.dialog.open||event.type==='storage'&&event.key!==recordsKey)return;
  if(event.type==='ps-game-account-updated')pendingNotice.textContent='';
  render();
 };window.addEventListener('ps-game-account-updated',refresh);window.addEventListener('storage',refresh);window.addEventListener('tenten-records-updated',refresh);shell.dialog.addEventListener('close',()=>{window.removeEventListener('ps-game-account-updated',refresh);window.removeEventListener('storage',refresh);window.removeEventListener('tenten-records-updated',refresh);},{once:true});
 render();shell.show();return shell.dialog;
}
