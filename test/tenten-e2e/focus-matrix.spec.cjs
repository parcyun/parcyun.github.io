const{test,expect}=require('@playwright/test');
const fixtureOrigin=new URL(process.env.TENTEN_TEST_URL||'http://127.0.0.1:43895').origin;
// Native browser input/editing is real; OS IME sequences below are synthetic, not Samsung/iOS keyboard hardware.
// A precomposed Korean syllable inside isComposing:true stays in its cell until an actual finish event.
async function setup(page){
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==fixtureOrigin)return route.abort();if(u.pathname==='/tentencross/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/tentencross/presentation.css"><body style="--accent:#ffb11a;--line:#777;--panel:#fff;--text:#222"><section id="game"><div class="answer-row"><div id="letters" class="answer-cells" style="display:flex;gap:8px"><input id="first"></div></div></section><button id="outside">다른 곳</button></body></html>'});return route.continue()});
 await page.goto('/tentencross/');await page.evaluate(async()=>{const{createLetterEntry}=await import('/tentencross/letter-entry.js');window.entryEvents={changes:[],submit:0,hint:0};window.entry=createLetterEntry(document.querySelector('#letters'),document.querySelector('#first'),{onChange:cells=>entryEvents.changes.push(cells),onSubmit:()=>entryEvents.submit++,onHint:()=>entryEvents.hint++});window.fixtureKey=0;});
}
async function config(page,length,values=[],options={}){await page.evaluate(({length,values,options})=>{window.entry.configure({key:`word-${++fixtureKey}`,length,values,lang:'en',...options});window.entry.focus(0);},{length,values,options});}
async function state(page){return page.evaluate(()=>({index:[...document.querySelectorAll('#letters input')].indexOf(document.activeElement),values:entry.getCells(),dom:[...document.querySelectorAll('#letters input')].map(e=>e.value)}));}
async function check(page,index,values){await expect.poll(()=>state(page)).toEqual({index,values,dom:values});}
async function paste(page,index,value){await page.locator('#letters input').nth(index).evaluate((e,value)=>{e.focus();const event=new Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(event,'clipboardData',{value:{getData:()=>value}});e.dispatchEvent(event);},value);}
async function ime(page,index,events){await page.locator('#letters input').nth(index).evaluate((e,events)=>{for(const event of events){if(event.value!==undefined)e.value=event.value;if(event.type==='input')e.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:!!event.composing,inputType:'insertCompositionText',data:event.value??e.value}));else e.dispatchEvent(new CompositionEvent(event.type,{bubbles:true,data:event.value??e.value}));}},events);}
async function settle(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
test.beforeEach(async({page})=>setup(page));

test('lengths 2–5: lower/upper English advances and final cell stays valid',async({page})=>{
 for(const length of[2,3,4,5]){await config(page,length);const values=Array(length).fill('');for(let index=0;index<length;index++){const letter=index%2?'B':'a';await page.locator('#letters input').nth(index).press(letter);values[index]=letter.toUpperCase();await check(page,Math.min(index+1,length-1),values);}}
});
test('middle-cell replacement preserves neighboring letters and selection',async({page})=>{
 await config(page,5,[...'ABCDE']);const middle=page.locator('#letters input').nth(2);await middle.focus();expect(await middle.evaluate(e=>[e.selectionStart,e.selectionEnd])).toEqual([0,1]);await middle.press('x');await check(page,3,[...'ABXDE']);await page.locator('#letters input').nth(1).focus();await page.locator('#letters input').nth(1).press('z');await check(page,2,[...'AZXDE']);
});
test('partial/full/overflow paste fills only remaining cells',async({page})=>{
 await config(page,5);await paste(page,1,'ab');await check(page,3,['','A','B','','']);await config(page,5);await paste(page,0,'abcde');await check(page,4,[...'ABCDE']);await config(page,3);await paste(page,1,'xyz');await check(page,2,['','X','Y']);
});
test('whitespace is removed and decomposed Korean becomes NFC syllables',async({page})=>{
 await config(page,3);await paste(page,0,' \t한\n글 ');await check(page,2,['한','글','']);
});
test('both IME finish event orders commit once without skipping a cell',async({page})=>{
 for(const order of['end-first','input-first']){await config(page,3);await ime(page,0,[{type:'compositionstart'},{type:'input',value:'각',composing:true}]);await check(page,0,['각','','']);const finish=[{type:'compositionend',value:'각'},{type:'input',value:'각',composing:false}];await ime(page,0,order==='end-first'?finish:finish.reverse());await settle(page);await check(page,1,['각','','']);}
});
test('intermediate consonant/vowel/final consonant stays until IME finish',async({page})=>{
 await config(page,3);await ime(page,0,[{type:'compositionstart'}]);
 for(const value of['ㄱ','가','각']){await ime(page,0,[{type:'input',value,composing:true}]);await settle(page);await check(page,0,[value,'','']);}
 await page.locator('#letters input').first().evaluate(e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:229,isComposing:true,bubbles:true})));expect(await page.evaluate(()=>entryEvents.submit)).toBe(0);
 await ime(page,0,[{type:'compositionend',value:'각'}]);await check(page,1,['각','','']);await page.locator('#letters input').nth(1).press('Enter');await page.locator('#letters input').nth(1).press('Shift+Enter');expect(await page.evaluate(()=>({submit:entryEvents.submit,hint:entryEvents.hint}))).toEqual({submit:1,hint:1});
});
test('Delete, Backspace and arrows retain positional holes and valid focus',async({page})=>{
 await config(page,4,[...'ABCD']);await page.locator('#letters input').nth(1).focus();await page.locator('#letters input').nth(1).press('Delete');await check(page,1,['A','','C','D']);await page.locator('#letters input').nth(1).press('Backspace');await check(page,0,['','','C','D']);await page.locator('#letters input').nth(0).press('ArrowRight');await check(page,1,['','','C','D']);await page.locator('#letters input').nth(1).press('ArrowLeft');await check(page,0,['','','C','D']);await page.locator('#letters input').nth(2).focus();await page.locator('#letters input').nth(2).press('Backspace');await check(page,2,['','','','D']);
});
test('word reconfiguration rejects delayed events from detached old fields',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await config(page,5);await page.evaluate(()=>{window.oldField=document.querySelectorAll('#letters input')[4];oldField.focus();oldField.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));oldField.value='각';});
 await config(page,2,['나','무']);await page.locator('#letters input').nth(1).focus();await page.evaluate(()=>{oldField.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'각'}));oldField.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:false,data:'각'}));});await settle(page);expect(errors).toEqual([]);await check(page,1,['나','무']);
});
test('word change clears reused first-field composition before new draft',async({page})=>{
 await config(page,3);await ime(page,0,[{type:'compositionstart'},{type:'input',value:'한',composing:true}]);await page.evaluate(()=>window.oldFirst=document.querySelector('#letters input'));await config(page,2,['A','B']);await page.locator('#letters input').nth(1).focus();await page.evaluate(()=>{oldFirst.value='한';oldFirst.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'한'}));oldFirst.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:false,data:'한'}));});await settle(page);await check(page,1,['A','B']);
});
test('disabled/end state cannot receive focus and reenabled entry works',async({page})=>{
 await config(page,3,['A','','']);await page.locator('#outside').focus();await page.evaluate(()=>{entry.configure({key:`word-${fixtureKey}`,length:3,values:['A','',''],disabled:true,lang:'en'});entry.focus(1);});await expect(page.locator('#letters input:disabled')).toHaveCount(3);await check(page,-1,['A','','']);await config(page,2);await page.locator('#letters input').first().press('a');await check(page,1,['A','']);
});
test('set/configure cancels a queued IME refocus without overriding a chosen cell',async({page})=>{
 await config(page,4);await page.evaluate(()=>{const first=document.querySelector('#letters input');first.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));first.value='한';first.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'한'}));first.focus();entry.set(['가','나','다','라']);entry.focus(3);});await settle(page);await check(page,3,['가','나','다','라']);
});
test('continuous Korean IME previews the next cell while keeping the composing native field intact',async({page},info)=>{
 await config(page,4);await ime(page,0,[{type:'compositionstart'}]);
 for(const[value,expected]of[['ㅎ',['ㅎ','','','']],['하',['하','','','']],['한',['한','','','']],['한ㄱ',['한','ㄱ','','']],['한그',['한','그','','']],['한글',['한','글','','']]]){
  await ime(page,0,[{type:'input',value,composing:true}]);await settle(page);expect(await page.evaluate(()=>entry.getCells())).toEqual(expected);await expect(page.locator('#letters input').first()).toHaveValue(value);await expect(page.locator('#letters input').first()).toBeFocused();
 }
 const preview=page.locator('.letter-composition-preview [data-composing=true]');await expect(preview).toHaveCount(1);await expect(preview).toBeVisible();expect(await preview.evaluate(e=>[...e.parentElement.children].indexOf(e))).toBe(1);await page.screenshot({path:info.outputPath('continuous-korean-preview.png'),animations:'disabled'});
});
test('leaving a composing field for another cell prevents late finish from stealing focus',async({page})=>{
 await config(page,4);await ime(page,0,[{type:'compositionstart'},{type:'input',value:'한',composing:true}]);await page.locator('#letters input').nth(3).focus();const before=await page.evaluate(()=>entry.getCells());expect(before[0]).toBe('한');await ime(page,0,[{type:'compositionend',value:'한'},{type:'input',value:'한',composing:false}]);await settle(page);await check(page,3,before);
});
test('removed old third field cannot mutate a valid same-index field in the new word',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await config(page,4);await page.evaluate(()=>{window.oldThird=document.querySelectorAll('#letters input')[2];oldThird.focus();oldThird.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));oldThird.value='각';});await config(page,4,[...'ABCD']);await page.locator('#letters input').nth(3).focus();await page.evaluate(()=>{oldThird.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'각'}));oldThird.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:false,data:'각'}));});await settle(page);expect(errors).toEqual([]);await check(page,3,[...'ABCD']);
});
test('same-word server update merges an untouched cell while preserving local edits',async({page})=>{
 await config(page,4,['A','B','','']);await page.locator('#letters input').nth(1).focus();await page.locator('#letters input').nth(1).press('x');await check(page,2,['A','X','','']);await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:['A','B','C',''],lang:'en'}));await check(page,2,['A','X','C','']);
});
test('own hint forces only the changed server cell and retains another local draft',async({page})=>{
 await config(page,4,[...'ABCD']);await page.locator('#letters input').nth(1).focus();await page.locator('#letters input').nth(1).press('x');await page.locator('#letters input').nth(3).focus();await page.locator('#letters input').nth(3).press('y');await check(page,3,[...'AXCY']);await page.evaluate(()=>entry.markWrong());await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:[...'AHCD'],forceChanged:true,lang:'en'}));await check(page,3,[...'AHCY']);await expect(page.locator('#letters')).not.toHaveAttribute('aria-invalid','true');
});
test('mixed complete-syllable and unfinished-consonant paste focuses the unfinished cell',async({page})=>{
 await config(page,4);await paste(page,0,'가ㄴ');await check(page,1,['가','ㄴ','','']);
});

test('locking during continuous composition materializes every cell and unlocking preserves the draft',async({page})=>{
 await config(page,4);await ime(page,0,[{type:'compositionstart'},{type:'input',value:'한글',composing:true}]);
 await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:[],disabled:true}));
 expect(await page.evaluate(()=>entry.getCells())).toEqual(['한','글','','']);expect(await page.locator('#letters input').evaluateAll(es=>es.map(e=>e.value))).toEqual(['한','글','','']);await expect(page.locator('.letter-composition-preview')).toHaveCount(0);expect(await page.locator('#letters input').evaluateAll(es=>es.every(e=>e.disabled))).toBeTruthy();
 await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:[],disabled:false}));expect(await page.evaluate(()=>entry.getCells())).toEqual(['한','글','','']);
});

test('canceling unchanged composition keeps the selected cell while intentionally retyping the same letter advances',async({page})=>{
 await config(page,3,['A','B','']);await page.locator('#letters input').first().evaluate(e=>{e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));e.value='A';e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:''}));e.dispatchEvent(new InputEvent('input',{bubbles:true,data:null,isComposing:false}));});await check(page,0,['A','B','']);
 await page.locator('#letters input').first().evaluate(e=>{e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));e.value='A';e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'A'}));});await check(page,1,['A','B','']);
});

test('a delayed explicit hint can reveal one dirty cell after the same server baseline already arrived',async({page})=>{
 await config(page,4,[...'ABCD']);await page.locator('#letters input').nth(1).focus();await page.locator('#letters input').nth(1).press('x');await page.locator('#letters input').nth(3).focus();await page.locator('#letters input').nth(3).press('y');
 await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:[...'AHCD']}));await check(page,3,[...'AXCY']);
 await page.evaluate(()=>entry.configure({key:`word-${fixtureKey}`,length:4,values:[...'AHCD'],forceIndices:[1]}));await check(page,3,[...'AHCY']);
});
