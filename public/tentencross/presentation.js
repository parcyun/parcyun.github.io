// The setup note is reserved for actionable errors, not default instructional copy.
const note=document.querySelector('#expert-note');
if(note){const clearDefault=()=>{if(/^(제한 시간 없이|모든 난이도 믹스|Take your time\.|All difficulty levels)/.test(note.textContent.trim()))note.textContent='';};new MutationObserver(clearDefault).observe(note,{childList:true,characterData:true,subtree:true});clearDefault();}
// Touch uses native horizontal scrolling; mouse dragging follows the same strip.
const peers=document.querySelector('#players');
let peerDrag;
peers?.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse'||event.button!==0)return;peerDrag={x:event.clientX,scroll:peers.scrollLeft};peers.setPointerCapture(event.pointerId);peers.classList.add('is-dragging');event.preventDefault();});
peers?.addEventListener('pointermove',event=>{if(peerDrag)peers.scrollLeft=peerDrag.scroll-(event.clientX-peerDrag.x);});
for(const name of ['pointerup','pointercancel','lostpointercapture'])peers?.addEventListener(name,()=>{peerDrag=null;peers.classList.remove('is-dragging');});
