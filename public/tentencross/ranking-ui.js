import {createRankingShell,formatGameTime} from '/game-panels.js';
import {compareRankingEfficiency} from '/spell-leaderboard.js';

const feedbackStyle=document.createElement('link');feedbackStyle.rel='stylesheet';feedbackStyle.href='/record-feedback.css?v=20261208-tenten';document.head.append(feedbackStyle);
const feedbackReady=Promise.all(['/game-sfx.js?v=20261208-tenten','/record-feedback.js?v=20261118-2'].map(src=>new Promise(resolve=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=resolve;document.head.append(script);})));
const awardsKey='ps:tenten-cross:record-awards:v1';
const modes=[['instant','Cross Check'],['submit','Super Summit']];
const contents={ko:[['korean','우리말풀이'],['subject','교과목 내용'],['english','영어말풀이']],en:[['korean','Korean words'],['subject','School subjects'],['english','English words']]};
const levels={ko:[['easy','초급'],['med','중급'],['hard','고급'],['challenge','도전'],['expert','전문가']],en:[['easy','Beginner'],['med','Intermediate'],['hard','Advanced'],['challenge','Challenge'],['expert','Expert']]};
const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};

// Size is deliberately absent from the board filters: all four sizes compete by score/time.
export function openTenTenRanking({initialConfig={},records=[],lang='ko'}={}){
 const en=lang==='en',locale=en?'en':'ko';
 const selected={mode:modes.some(([id])=>id===initialConfig.mode)?initialConfig.mode:'instant',content:contents[locale].some(([id])=>id===initialConfig.content)?initialConfig.content:'korean',level:levels[locale].some(([id])=>id===initialConfig.level)?initialConfig.level:'easy'};
 const shell=createRankingShell({title:en?'TenTen Cross rankings':'TenTen Cross 랭킹',note:en?'Highest score per time · All board sizes together · Records in this browser':'소요 시간 대비 점수가 높은 순 · 모든 게임 크기 통합 · 이 브라우저의 기록',lang});
 shell.dialog.classList.add('tenten-ranking');
 let cancelAward,renderGeneration=0;
 const mine=shell.mine;mine.classList.add('ps-best-record');mine.tabIndex=-1;
 const label=el('div','ps-best-record-label'),kicker=el('span','ranking-mine-kicker','MY BEST RECORD'),title=el('h3','ranking-mine-title'),badge=el('span','gg-ranking-renewed',en?'NEW!':'경신!'),player=el('p','');label.append(kicker,title,badge,player);
 const lastBox=el('section','ps-last-ranking'),info=el('p','ranking-mine-info ps-best-record-score');mine.replaceChildren(label,lastBox,info);
 shell.dialog.addEventListener('close',()=>cancelAward?.());
 const filters=shell.dialog.querySelector('.ranking-filters');
 const groups=[{id:'mode',title:en?'Game mode':'게임 종류',options:modes},{id:'content',title:en?'Clue content':'문제 내용',options:contents[locale]},{id:'level',title:en?'Difficulty':'난이도',options:levels[locale]}];
 for(const [index,group]of groups.entries()){
  const section=el('section','tenten-rank-group'),heading=el('h3','',`${String(index+1).padStart(2,'0')} / ${group.title}`),buttons=el('div','tenten-rank-options');
  buttons.setAttribute('role','group');buttons.setAttribute('aria-label',group.title);
  for(const[value,label]of group.options){const button=el('button','',label);if(!en&&group.id==='content'){button.replaceChildren();const parts=label==='교과목 내용'?['교과목','내용']:[label.slice(0,-2),'풀이'];button.append(parts[0],document.createElement('wbr'),parts[1]);}button.type='button';button.dataset.filter=group.id;button.dataset.value=value;button.onclick=()=>{selected[group.id]=value;render();};buttons.append(button);}
  section.append(heading,buttons);filters.append(section);
 }
 function normalized(record){const key=String(record.key||'').split(':');return{...record,mode:record.mode||key[0],level:record.level||record.diff||key[1],content:record.content||key[3]};}
 function render(){
  const generation=++renderGeneration;
  for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(selected[button.dataset.filter]===button.dataset.value));
  const source=typeof records==='function'?records():records;
  const rows=(Array.isArray(source)?source:[]).map(normalized).filter(r=>r.mode===selected.mode&&r.content===selected.content&&r.level===selected.level&&Number.isFinite(r.score)&&r.score>=0&&Number.isFinite(r.elapsedMs)&&r.elapsedMs>0).sort(compareRankingEfficiency);
  const head=shell.dialog.querySelector('thead tr');head.replaceChildren();
  for(const label of en?['Rank','Player','Score/min',selected.mode==='submit'?'Attempts':'Max combo','Score','Time','Played']:['순위','플레이어','분당 점수',selected.mode==='submit'?'제출 횟수':'최대 콤보','점수','소요 시간','플레이 일시'])head.append(el('th','',label));
  shell.tbody.replaceChildren();
  if(!rows.length){const row=shell.tbody.insertRow(),cell=row.insertCell();cell.colSpan=7;cell.className='tenten-rank-empty';cell.textContent=en?'No completed records for these filters yet.':'선택한 설정으로 완성한 기록이 아직 없습니다.';}
  else{let rank=1;rows.forEach((record,index)=>{if(index&&compareRankingEfficiency(record,rows[index-1])!==0)rank=index+1;const row=shell.tbody.insertRow();const player=record.nickname||record.name||(en?'This browser':'이 브라우저');const efficiency=Math.round(record.score*60000/record.elapsedMs).toLocaleString();const played=Number.isFinite(record.playedAt)?new Date(record.playedAt).toLocaleString(en?'en-US':'ko-KR'):'—';const metric=selected.mode==='submit'?(Number.isInteger(record.attempts)?record.attempts:'—'):(record.maxCombo??'—');for(const value of[rank,player,efficiency,metric,record.score.toLocaleString(),formatGameTime(record.elapsedMs),played])row.insertCell().textContent=String(value);});}
  cancelAward?.();badge.classList.remove('is-renewed');
  const identity=window.psGameCommentIdentity?.(),owner=identity?.id||'browser';
  const personal=rows.filter(r=>(r.profileId||'browser')===owner),best=personal[0],last=[...personal].sort((a,b)=>b.playedAt-a.playedAt)[0];
  title.textContent=[modes.find(([v])=>v===selected.mode)[1],contents[locale].find(([v])=>v===selected.content)[1],levels[locale].find(([v])=>v===selected.level)[1]].join(' · ');
  player.textContent=identity?.name||best?.nickname||(en?'This browser':'이 브라우저');info.replaceChildren();lastBox.replaceChildren();lastBox.hidden=!last;
  if(last){lastBox.append(el('small','',en?'LAST RECORD':'LAST RECORD · 최근 기록'),el('strong','',last.score.toLocaleString()+(en?' pts':'점')),el('span','',formatGameTime(last.elapsedMs)));}
  if(best){const rank=1+rows.filter(r=>compareRankingEfficiency(r,best)<0).length;info.append(el('strong','',en?`#${rank}`:`${rank}위`),el('b','',best.score.toLocaleString()+(en?' pts':'점')),el('span','',formatGameTime(best.elapsedMs)),el('span','',Math.round(best.score*60000/best.elapsedMs).toLocaleString()+(en?' pts/min':'점/분')));
   let pending={};try{pending=JSON.parse(localStorage.getItem(awardsKey)||'{}');}catch{}
   if(pending[best.id]){feedbackReady.then(()=>{if(!shell.dialog.open||generation!==renderGeneration)return;try{const data=JSON.parse(localStorage.getItem(awardsKey)||'{}');if(!data[best.id])return;delete data[best.id];localStorage.setItem(awardsKey,JSON.stringify(data));}catch{}cancelAward=window.psRecordFeedback?.celebrate(shell.dialog,badge);});}
  }else info.textContent=en?'Complete a round to set your first record.':'라운드를 완성하면 내 최고 기록이 표시돼요.';
  shell.dialog.querySelector('.ranking-scroll').scrollTop=0;
 }
 const refresh=()=>{if(shell.dialog.open)render();};window.addEventListener('ps-game-account-updated',refresh);window.addEventListener('storage',refresh);shell.dialog.addEventListener('close',()=>{window.removeEventListener('ps-game-account-updated',refresh);window.removeEventListener('storage',refresh);},{once:true});
 render();shell.show();return shell.dialog;
}
