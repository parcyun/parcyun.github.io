const{test,expect}=require('@playwright/test');
async function ready(page){
 await page.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:sound','off')});
 await page.route('**/api/ranking-receipt',route=>route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({error:'Private QA does not publish ranking data'})}));
 await page.route('**/api/rankings',route=>route.request().method()==='POST'?route.fulfill({status:403,contentType:'application/json',body:'{}'}):route.continue());
 await page.goto('/tentencross/');await page.locator('#ps-game-intro').waitFor({state:'hidden'});
}
async function start(page,mode='submit',{size}={}){
 await ready(page);await page.locator(`[name=mode][value=${mode}]`).check();if(size)await page.locator(`[name=size][value="${size}"]`).check();const created=page.waitForResponse(r=>r.url().endsWith('/api/rooms')&&r.request().method()==='POST');await page.locator('.play-btn').click();const session=await(await created).json();await expect(page.locator('#game')).toBeVisible();return session;
}
async function closeRoom(page,session){await page.request.post(`/api/rooms/${session.room.code}/action`,{data:{token:session.player.token,action:{type:'leave'}}});}
async function selectWord(page,word){await page.locator(word.d==='a'?'#across':'#down').click();await page.locator('#clues .clue').filter({hasText:word.q}).first().click();await expect(page.locator('#question')).toHaveText(word.q);}
const cells=page=>page.locator('#answer-cells input');
const values=page=>cells(page).evaluateAll(es=>es.map(e=>e.value));
const focused=page=>cells(page).evaluateAll(es=>es.indexOf(document.activeElement));
function longest(session){return session.room.words.reduce((a,b)=>a.a.length>=b.a.length?a:b);}
async function holdAction(page,type,{afterFetch=false}={}){
 let release,enteredResolve;const gate=new Promise(r=>release=r),entered=new Promise(r=>enteredResolve=r);let taken=false;
 const pattern='**/api/rooms/*/action';
 const handler=async route=>{
  if(taken||route.request().postDataJSON()?.action?.type!==type)return route.continue();
  taken=true;let response;if(afterFetch)response=await route.fetch();enteredResolve();await gate;
  if(!response)response=await route.fetch();await route.fulfill({response});
 };
 await page.route(pattern,handler);
 return{entered,release,async done(){release();await page.unroute(pattern,handler);}};
}
async function settled(page){await page.waitForTimeout(180);}

test('peer browser updates pristine cells without erasing the current local draft',async({page,browser})=>{
 const session=await start(page),word=longest(session),context=await browser.newContext(),peer=await context.newPage();
 try{
  await selectWord(page,word);await ready(peer);await peer.locator('#join-game').click();await peer.locator('#join-code').fill(session.room.code);const joined=peer.waitForResponse(r=>r.url().endsWith('/join'));await peer.locator('#join-form button[type=submit]').click();await joined;await expect(peer.locator('#game')).toBeVisible();await selectWord(peer,word);
  await cells(page).last().fill('힣');const beforeFocus=await focused(page);await cells(peer).first().fill('나');const saved=peer.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='answer');await peer.locator('#word-submit').click();await saved;
  await expect(cells(page).first()).toHaveValue('나');await expect(cells(page).last()).toHaveValue('힣');expect(await focused(page)).toBe(beforeFocus);
 }finally{await closeRoom(page,session);await context.close();}
});

test('own hint changes its server cell and retains all other unsaved letters',async({page})=>{
 const session=await start(page),word=longest(session);
 try{await selectWord(page,word);await cells(page).last().fill('힣');const hint=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='hint');await page.locator('#hint').click();await hint;await expect(cells(page).first()).toHaveValue([...word.a][0]);await expect(cells(page).last()).toHaveValue('힣');}finally{await closeRoom(page,session);}
});

for(const action of ['hint','answer'])test(`late ${action} cannot change a newer selected clue, draft, or caret`,async({page})=>{
 const session=await start(page),first=longest(session),other=session.room.words.find(w=>w!==first);let held;
 try{
  await selectWord(page,first);if(action==='answer')await cells(page).first().fill(first.a);held=await holdAction(page,action);const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type===action);await page.locator(action==='hint'?'#hint':'#word-submit').click();await held.entered;
  await selectWord(page,other);await cells(page).last().fill('힣');const cursor=await focused(page);held.release();await response;await settled(page);
  await expect(page.locator('#question')).toHaveText(other.q);await expect(cells(page).last()).toHaveValue('힣');expect(await focused(page)).toBe(cursor);await expect(page.locator('#answer-cells')).not.toHaveClass(/is-wrong/);
 }finally{await held?.done();await closeRoom(page,session);}
});

test('late full save retains newer edits in the same word and does not auto-advance',async({page})=>{
 const session=await start(page),word=longest(session);let held;
 try{await selectWord(page,word);await cells(page).first().fill(word.a);held=await holdAction(page,'answer');const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='answer');await page.locator('#word-submit').click();await held.entered;await cells(page).last().fill('힣');const cursor=await focused(page);held.release();await response;await settled(page);await expect(page.locator('#question')).toHaveText(word.q);await expect(cells(page).last()).toHaveValue('힣');expect(await focused(page)).toBe(cursor);}finally{await held?.done();await closeRoom(page,session);}
});

test('reselecting the same clue explicitly cancels an old save auto-advance',async({page})=>{
 const session=await start(page),word=longest(session);let held;
 try{await selectWord(page,word);await cells(page).first().fill(word.a);held=await holdAction(page,'answer');const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='answer');await page.locator('#word-submit').click();await held.entered;await page.locator('#clues .clue.active').click();await expect.poll(()=>focused(page)).toBe(0);const cursor=await focused(page);held.release();await response;await settled(page);await expect(page.locator('#question')).toHaveText(word.q);expect(await focused(page)).toBe(cursor);}finally{await held?.done();await closeRoom(page,session);}
});

test('late wrong Cross Check response does not shake a newer draft',async({page})=>{
 const session=await start(page,'instant'),word=longest(session);let held;
 try{await selectWord(page,word);await cells(page).first().fill('힣');held=await holdAction(page,'answer');const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='answer');await page.locator('#word-submit').click();await held.entered;await cells(page).first().fill(word.a);const current=await values(page),cursor=await focused(page);held.release();await response;await settled(page);expect(await values(page)).toEqual(current);expect(await focused(page)).toBe(cursor);await expect(page.locator('#answer-cells')).not.toHaveClass(/is-wrong/);await expect(page.locator('#answer-cells')).not.toHaveAttribute('aria-invalid','true');}finally{await held?.done();await closeRoom(page,session);}
});

test('late HTTP response after SSE auto-advance cannot refocus the next word draft',async({page})=>{
 const session=await start(page),word=longest(session);let held;
 try{await selectWord(page,word);await cells(page).first().fill(word.a);held=await holdAction(page,'answer',{afterFetch:true});const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='answer');await page.locator('#word-submit').click();await held.entered;await expect(page.locator('#question')).not.toHaveText(word.q);const next=await page.locator('#question').innerText();await cells(page).first().fill('힣');const current=await values(page),cursor=await focused(page);held.release();await response;await settled(page);await expect(page.locator('#question')).toHaveText(next);expect(await values(page)).toEqual(current);expect(await focused(page)).toBe(cursor);}finally{await held?.done();await closeRoom(page,session);}
});

test('pending hint response leaves a newly opened modal input focused',async({page})=>{
 const session=await start(page);let held;
 try{held=await holdAction(page,'hint');const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type==='hint');await page.locator('#hint').click();await held.entered;await page.evaluate(()=>{const dialog=document.createElement('dialog');dialog.id='focus-qa-dialog';dialog.innerHTML='<input id="focus-qa-modal-input" aria-label="QA modal input">';document.body.append(dialog);dialog.showModal();dialog.querySelector('input').focus();});held.release();await response;await settled(page);await expect(page.locator('#focus-qa-modal-input')).toBeFocused();}finally{await held?.done();await closeRoom(page,session);}
});


test('overlapping hints from the same editing intent reveal both changed cells without clearing other draft cells',async({page})=>{
 const session=await start(page),word=longest(session);const held=[];let release;const gate=new Promise(resolve=>release=resolve);
 const handler=async route=>{if(route.request().postDataJSON()?.action?.type!=='hint')return route.continue();held.push(route);await gate;const response=await route.fetch();await route.fulfill({response});};
 try{await selectWord(page,word);await cells(page).first().fill('힣'.repeat(word.a.length));await page.route('**/api/rooms/*/action',handler);await page.locator('#hint').click();await page.locator('#hint').click();await expect.poll(()=>held.length).toBe(2);release();await expect(cells(page).nth(0)).toHaveValue([...word.a][0]);await expect(cells(page).nth(1)).toHaveValue([...word.a][1]);if(word.a.length>2)await expect(cells(page).last()).toHaveValue('힣');await expect(page.locator('#question')).toHaveText(word.q);}
 finally{release();await page.unroute('**/api/rooms/*/action',handler);await closeRoom(page,session);}
});


test('older own POST after a higher peer event still applies only the current hint cell and advances a saved word once',async({page})=>{
 await page.addInitScript(()=>{
  const Native=window.EventSource;
  window.EventSource=class extends Native{set onmessage(handler){super.onmessage=event=>{const state=JSON.parse(event.data),drop=window.__focusDropOwn;if(drop&&state.event?.actor===drop.actor&&state.event?.type===drop.type){window.__focusDroppedRevision=state.revision;window.__focusDropOwn=null;return;}handler(event);window.__focusDeliveredRevision=state.revision;};}};
 });
 const session=await start(page,'submit',{size:10}),word=longest(session),index=session.room.words.indexOf(word),otherIndex=session.room.words.findIndex(w=>w!==word);let held;
 const joined=await page.request.post(`/api/rooms/${session.room.code}/join`,{data:{profile:{name:'Focus QA peer'}}}),peer=await joined.json();
 async function replaceOwnEvent(type){
  await page.evaluate(({actor,type})=>window.__focusDropOwn={actor,type},{actor:session.player.id,type});
  held=await holdAction(page,type==='hint'?'hint':'answer',{afterFetch:true});const response=page.waitForResponse(r=>r.request().postDataJSON()?.action?.type===(type==='hint'?'hint':'answer'));
  await page.locator(type==='hint'?'#hint':'#word-submit').click();await held.entered;await expect.poll(()=>page.evaluate(()=>window.__focusDropOwn)).toBeNull();
  const higherResponse=await page.request.post(`/api/rooms/${session.room.code}/action`,{data:{token:peer.player.token,action:{type:'hint',index:otherIndex}}}),higher=await higherResponse.json();
  await expect.poll(()=>page.evaluate(()=>window.__focusDeliveredRevision)).toBeGreaterThanOrEqual(higher.revision);return{response,higher};
 }
 try{
  await selectWord(page,word);await cells(page).first().fill('힣'.repeat(word.a.length));
  let pending=await replaceOwnEvent('hint');await expect(cells(page).first()).toHaveValue('힣');held.release();let own=await(await pending.response).json();expect(own.revision).toBeLessThan(pending.higher.revision);expect(own.event.cell).toBe(`${word.r},${word.c}`);await expect(cells(page).first()).toHaveValue([...word.a][0]);if(word.a.length>2)await expect(cells(page).last()).toHaveValue('힣');await held.done();held=null;
  await cells(page).first().fill(word.a);pending=await replaceOwnEvent('saved');await expect(page.locator('#question')).toHaveText(word.q);held.release();own=await(await pending.response).json();expect(own.revision).toBeLessThan(pending.higher.revision);expect(own.event.index).toBe(index);await expect(page.locator('#question')).not.toHaveText(word.q);await expect.poll(()=>focused(page)).toBeGreaterThanOrEqual(0);
 }finally{await held?.done();await closeRoom(page,session);}
});
