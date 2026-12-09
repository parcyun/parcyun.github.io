// Keep the native IME buffer intact; completed input uses one real field per cell.
export function createLetterEntry(host,first,{onSubmit,onHint,onChange}={}){
 let key='',inputs=[],cells=[],serverCells=[],disabled=false,composing=-1,focusVersion=0,editVersion=0,preview;
 const chars=value=>Array.from(String(value||'').normalize('NFC').toUpperCase().replace(/\s/g,''));
 const jamo=ch=>/[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff]/.test(ch);
 function clearInvalid(){host.removeAttribute('aria-invalid');host.classList.remove('is-wrong');for(const input of inputs)input.removeAttribute('aria-invalid');}
 function hidePreview(){preview?.remove();preview=null;host.classList.remove('is-ime-buffer');}
 function getCells(){const result=cells.slice();if(composing>=0&&inputs[composing]){result[composing]='';chars(inputs[composing].value).slice(0,inputs.length-composing).forEach((ch,offset)=>result[composing+offset]=ch);}return result;}
 function drawPreview(){
  const letters=chars(inputs[composing]?.value);if(letters.length<2){hidePreview();return;}
  if(!preview){preview=document.createElement('div');preview.className='letter-composition-preview';preview.setAttribute('aria-hidden','true');host.append(preview);}
  host.classList.add('is-ime-buffer');const active=Math.min(inputs.length-1,composing+letters.length-1);
  preview.replaceChildren(...getCells().map((ch,index)=>{const cell=document.createElement('span');cell.className='letter-composition-cell';cell.textContent=ch;cell.dataset.composing=String(index===active);return cell;}));
 }
 function focus(index){focusVersion++;if(disabled||!inputs.length)return;const next=index??Math.max(0,cells.findIndex(value=>!value)),input=inputs[Math.max(0,Math.min(inputs.length-1,next))];input.focus({preventScroll:true});input.select();}
 function advance(index,origin){focus(index);const version=focusVersion;requestAnimationFrame(()=>{if(version===focusVersion&&document.activeElement===origin)focus(index);});}
 function commit(index,value,move=true){
  focusVersion++;editVersion++;const letters=chars(value);
  if(!letters.length){cells[index]='';inputs[index].value='';}
  else{for(let offset=0;offset<letters.length&&index+offset<inputs.length;offset++){cells[index+offset]=letters[offset];inputs[index+offset].value=letters[offset];}if(move){const unfinished=letters.findIndex(jamo);advance(Math.min(inputs.length-1,index+(unfinished<0?letters.length:unfinished)),inputs[index]);}}
  clearInvalid();onChange?.(cells.slice());
 }
 function finish(index,input){
  if(disabled||inputs[index]!==input||!input.isConnected)return;
  const active=document.activeElement===input;
  if(composing>=0&&composing!==index&&!active)return;
  if(composing===index||active){composing=-1;hidePreview();}
  const letters=chars(input.value),unchanged=letters.length?letters.every((ch,offset)=>cells[index+offset]===ch):!cells[index];
  if(!active&&unchanged)return;
  commit(index,input.value,active);
 }
 function bind(input,index){
  let compositionStart='',cancelledValue;
  input.removeAttribute('maxlength');input.autocomplete='off';input.setAttribute('autocorrect','off');input.autocapitalize='characters';input.spellcheck=false;input.setAttribute('enterkeyhint','done');
  input.addEventListener('pointerdown',()=>{focusVersion++;editVersion++;});
  input.addEventListener('focus',()=>{if(composing>=0&&composing!==index){const previous=composing;finish(previous,inputs[previous]);}input.select();});
  input.addEventListener('compositionstart',()=>{if(disabled||inputs[index]!==input)return;focusVersion++;editVersion++;compositionStart=input.value;cancelledValue=undefined;composing=index;clearInvalid();});
  input.addEventListener('compositionend',event=>{if(inputs[index]!==input)return;if(composing===index&&event.data===''&&input.value===compositionStart){composing=-1;hidePreview();cancelledValue=input.value;return;}finish(index,input);});
  input.addEventListener('input',event=>{
   if(disabled||inputs[index]!==input||!input.isConnected)return;
   if(cancelledValue!==undefined&&input.value===cancelledValue&&(event.data==null||event.data===''))return;cancelledValue=undefined;
   if(event.isComposing||composing===index&&event.inputType==='insertCompositionText'){
    if(document.activeElement===input){focusVersion++;editVersion++;composing=index;drawPreview();}return;
   }
   finish(index,input);
  });
  input.addEventListener('paste',event=>{if(disabled||composing===index)return;event.preventDefault();commit(index,event.clipboardData.getData('text'));});
  input.addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229||composing===index)return;
   if(event.key==='Enter'){event.preventDefault();event.shiftKey?onHint?.():onSubmit?.();return;}
   if(event.key==='Backspace'&&!input.value&&index>0){event.preventDefault();editVersion++;cells[index-1]='';inputs[index-1].value='';clearInvalid();focus(index-1);onChange?.(cells.slice());}
   else if(event.key==='ArrowLeft'&&index>0){event.preventDefault();editVersion++;focus(index-1);}
   else if(event.key==='ArrowRight'&&index<inputs.length-1){event.preventDefault();editVersion++;focus(index+1);}
   else if(event.key==='Tab'){focusVersion++;editVersion++;}
  });
 }
 function sync(values,{forceChanged=false,forceIndices=[]}={}){
  const incoming=inputs.map((_,index)=>String(values[index]||'')),local=getCells(),bufferLength=composing<0?0:Math.max(1,chars(inputs[composing].value).length);let changed=false;
  incoming.forEach((value,index)=>{const inComposition=composing>=0&&index>=composing&&index<composing+bufferLength;if(!inComposition&&(local[index]===serverCells[index]||forceIndices.includes(index)||forceChanged&&value!==serverCells[index])){if(cells[index]!==value)changed=true;cells[index]=value;inputs[index].value=value;}});
  serverCells=incoming;if((forceChanged||forceIndices.length)&&changed)clearInvalid();if(composing>=0)drawPreview();
 }
 function configure({key:nextKey,length,values=[],disabled:locked=false,lang='ko',forceChanged=false,forceIndices=[]}){
  disabled=locked;
  if(nextKey!==key){
   focusVersion++;editVersion++;composing=-1;hidePreview();key=nextKey;
   const lead=inputs.length?first.cloneNode(false):first;inputs=[lead];for(let i=1;i<length;i++)inputs.push(document.createElement('input'));
   host.replaceChildren(...inputs);inputs.forEach(bind);set(values);serverCells=cells.slice();
  }else sync(values,{forceChanged,forceIndices});
  if(disabled){if(composing>=0){set(getCells());editVersion++;}composing=-1;hidePreview();focusVersion++;}
  inputs.forEach((input,index)=>{input.disabled=disabled;input.placeholder='';input.setAttribute('aria-label',lang==='en'?`Letter ${index+1} of ${length}`:`정답 ${length}글자 중 ${index+1}번째 글자`);});host.style.setProperty('--answer-letters',length);
 }
 function set(values){focusVersion++;composing=-1;hidePreview();cells=inputs.map((_,index)=>String(values[index]||''));inputs.forEach((input,index)=>input.value=cells[index]);clearInvalid();}
 return{configure,set,focus,clearInvalid,getCells,revision:()=>editVersion,markWrong(){host.setAttribute('aria-invalid','true');host.classList.remove('is-wrong');void host.offsetWidth;host.classList.add('is-wrong');inputs.forEach(input=>input.setAttribute('aria-invalid','true'));}};
}
