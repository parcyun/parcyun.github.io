// Visual state follows saved room values; editing a local letter is not a save.
export function createSubmissionFeedback({panel,submitButton,message,onWrong=()=>{}}){
 const text=document.createElement('span');text.className='game-message-text';
 const status=document.createElement('span');status.id='summit-submit-status';status.className='summit-submit-status';status.hidden=true;status.setAttribute('role','status');message.replaceChildren(status,text);
 const popup=document.createElement('div');popup.id='summit-wrong-popup';popup.hidden=true;popup.setAttribute('role','status');popup.setAttribute('aria-live','polite');document.body.append(popup);
 let roundKey='',previous='',lastEventId,stickyWrong=false,popupTimer,flash;
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function clearFlash(){if(flash){flash.getAnimations().forEach(a=>a.cancel());flash.remove();flash=null;}}
 function clearPopup(){clearTimeout(popupTimer);popup.hidden=true;popup.getAnimations().forEach(animation=>animation.cancel());}
 function reset(){roundKey='';previous='';lastEventId=undefined;stickyWrong=false;delete panel.dataset.submissionState;clearFlash();clearPopup();status.hidden=true;status.textContent='';submitButton.removeAttribute('title');submitButton.removeAttribute('aria-describedby');}
 function readyFlash(){clearFlash();if(reduced())return;const overlay=document.createElement('span');overlay.className='summit-ready-flash';overlay.setAttribute('aria-hidden','true');panel.append(overlay);flash=overlay;const animation=overlay.animate([{opacity:0},{opacity:.25,offset:.35},{opacity:0}],{duration:300,easing:'ease-out'});animation.finished.then(()=>{overlay.remove();if(flash===overlay)flash=null;}).catch(()=>{});}
 function wrongPopup(lang){clearPopup();popup.textContent=lang==='en'?'INCORRECT!':'오답!';popup.hidden=false;if(!reduced())popup.animate([{opacity:0,transform:'scale(.72)'},{opacity:1,transform:'scale(1.08)',offset:.16},{opacity:1,transform:'scale(1)',offset:.36},{opacity:1,transform:'scale(1)',offset:.75},{opacity:0,transform:'scale(1)',offset:1}],{duration:900,easing:'linear',fill:'forwards'});popupTimer=setTimeout(()=>{popup.hidden=true;},900);onWrong();}
 function update(room,session,{allFilled=false,lang='ko'}={}){
  if(room?.config?.mode!=='submit'||room.phase==='ended'){reset();return;}
  const key=room.code+':'+room.round,newRound=key!==roundKey,event=room.event;
  if(newRound){reset();roundKey=key;lastEventId=event?.id;stickyWrong=event?.type==='attempt';}
  const newEvent=event&&event.id!==lastEventId;
  if(newEvent){lastEventId=event.id;if(event.type==='attempt')stickyWrong=true;else if(['saved','hint','correct','complete','round'].includes(event.type))stickyWrong=false;}
  const next=room.phase==='celebrating'?'complete':['editing','ready','wrong','complete'].includes(room.submissionState)?room.submissionState:stickyWrong?'wrong':allFilled?'ready':'editing';
  panel.dataset.submissionState=next;
  if(!newRound&&next==='ready'&&['editing','wrong'].includes(previous))readyFlash();
  else if(next!=='ready')clearFlash();
  if(next==='complete')clearPopup();else if(newEvent&&event.type==='attempt')wrongPopup(lang);
  const host=Boolean(session&&(session.id===room.host));
  submitButton.hidden=false;submitButton.disabled=room.phase!=='playing'||!host||!allFilled;
  const guestText=lang==='en'?'Only the host can submit all answers.':'방장만 전체 답안을 제출할 수 있어요.';
  status.hidden=host;status.textContent=host?'':guestText;
  if(host){submitButton.removeAttribute('title');submitButton.removeAttribute('aria-describedby');}else{submitButton.title=guestText;submitButton.setAttribute('aria-describedby',status.id);}
  previous=next;
 }
 return{update,reset,notify(value){text.textContent=value;}};
}
