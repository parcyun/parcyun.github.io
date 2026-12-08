const{test,expect}=require('@playwright/test');
const app=process.env.TENTEN_TEST_URL||'http://127.0.0.1:43895',api=process.env.TENTEN_API_URL||new URL(app).origin;
const allowedOrigins=[new URL(app).origin,new URL(api).origin];
// All requests use the local fixture and actual Rooms engine; public ranking and receipt writes are blocked.
async function ready(page){
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(!allowedOrigins.includes(u.origin)||u.pathname.startsWith('/api/ranking'))return route.abort();return route.continue()});
 await page.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:sound','off')});
 await page.goto('/tentencross/');await page.locator('#ps-game-intro').waitFor({state:'hidden'});
 await page.evaluate(()=>{window.readyFlashAdds=0;new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('.summit-ready-flash'))window.readyFlashAdds++;}).observe(document.body,{childList:true,subtree:true})});
}
async function action(page,session,action){const response=await page.request.post(new URL(`/api/rooms/${session.code}/action`,api).href,{data:{token:session.token,action}});return{status:response.status(),data:await response.json()};}
async function state(page,session){const result=await action(page,session,{type:'heartbeat'});expect(result.status).toBe(200);return result.data;}
async function room(browser,{mode='submit',reducedMotion='no-preference'}={}){
 const hostContext=await browser.newContext({viewport:{width:1280,height:900},reducedMotion}),guestContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion});
 const host=await hostContext.newPage(),guest=await guestContext.newPage();await ready(host);await ready(guest);
 await host.locator(`[name=mode][value=${mode}]`).check();await host.locator('[name=size][value="5"]').check();const created=host.waitForResponse(r=>new URL(r.url()).pathname==='/api/rooms'&&r.request().method()==='POST');await host.locator('.play-btn').click();const data=await(await created).json(),hostSession={code:data.room.code,...data.player};
 await guest.locator('#join-game').click();await guest.locator('#join-code').fill(hostSession.code);const joined=guest.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/join'));await guest.locator('#join-form button[type=submit]').click();const join=await(await joined).json(),guestSession={code:hostSession.code,...join.player};await expect(guest.locator('#game')).toBeVisible();
 return{host,guest,pages:[host,guest],hostSession,guestSession,words:data.room.words,async close(){try{const response=await fetch(new URL(`/api/rooms/${hostSession.code}/action`,api),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:hostSession.token,action:{type:'leave'}}),signal:AbortSignal.timeout(6000)});const ended=await response.json();if(response.ok)expect(ended.phase).toBe('ended');else expect(ended.error).toMatch(/진행 중인 게임을 찾을 수 없습니다/);console.log('Private QA room cleanup confirmed');}finally{await hostContext.close();await guestContext.close()}}};
}
async function phase(pages,value){await Promise.all(pages.map(page=>expect(page.locator('.board-panel')).toHaveAttribute('data-submission-state',value)));if(value!=='complete'){const width={editing:'1px',ready:'3px',wrong:'2px'}[value],color=value==='wrong'?'rgb(255, 85, 85)':'rgb(255, 177, 26)';for(const p of pages){const style=await p.locator('.board-panel').evaluate(e=>{const s=getComputedStyle(e,'::before');return{width:s.borderTopWidth,color:s.borderTopColor}});expect(style).toEqual({width,color});}}}
async function fill(page,session,words,correct){for(let index=0;index<words.length;index++){const cells=correct?Array.from(words[index].a):Array(words[index].a.length).fill('힣');const result=await action(page,session,{type:'answer',index,cells});expect(result.status).toBe(200);expect(result.data.error).toBeUndefined()}}
async function select(page,word){await page.locator(word.d==='a'?'#across':'#down').click();await page.locator('.clue').filter({hasText:word.q}).first().click();}
async function flashCounts(pages){return Promise.all(pages.map(page=>page.evaluate(()=>window.readyFlashAdds)))}
async function geometry(pages){return Promise.all(pages.map(async p=>{await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));return p.evaluate(()=>{const game=document.querySelector('#game');return['.board-panel','#board'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return{x:r.x+game.scrollLeft,y:r.y+game.scrollTop,width:r.width,height:r.height}})})}));}
async function sameGeometry(pages,baseline,label){const current=await geometry(pages);for(let page=0;page<current.length;page++)for(let element=0;element<current[page].length;element++)for(const key of['x','y','width','height'])expect(Math.abs(current[page][element][key]-baseline[page][element][key]),`${label} page${page} element${element} ${key}`).toBeLessThan(1);}
function unchanged(room){return{revision:room.revision,submissionState:room.submissionState,submitAttempts:room.submitAttempts,score:room.score}}

test('guest whole-board submit stays disabled and direct calls cannot change state',async({browser})=>{
 const r=await room(browser);try{await phase(r.pages,'editing');await expect(r.guest.locator('#submit-all')).toBeDisabled();await expect(r.guest.locator('#summit-submit-status')).toContainText('방장');
  for(const filled of[false,true]){if(filled){await fill(r.host,r.hostSession,r.words,false);await phase(r.pages,'ready');await expect(r.host.locator('#submit-all')).toBeEnabled();}const before=await state(r.host,r.hostSession),attempt=await action(r.guest,r.guestSession,{type:'submitAll'});expect(attempt.status).toBe(400);expect(attempt.data.error).toBe('전체 답안은 방장만 제출할 수 있습니다.');const after=await state(r.host,r.hostSession);expect(unchanged(after)).toEqual(unchanged(before));await expect(r.guest.locator('#submit-all')).toBeDisabled();await expect(r.host.locator('#summit-wrong-popup')).not.toBeVisible();}
 }finally{await r.close()}
});

test('partial to ready flashes once, shared wrong persists, edit clears it, correct advances',async({browser},info)=>{
 const r=await room(browser);try{
  const partial=Array(r.words[0].a.length).fill('');partial[0]='가';await action(r.host,r.hostSession,{type:'answer',index:0,cells:partial});await phase(r.pages,'editing');expect(await flashCounts(r.pages)).toEqual([0,0]);const baseline=await geometry(r.pages);
  await fill(r.host,r.hostSession,r.words,false);await phase(r.pages,'ready');await sameGeometry(r.pages,baseline,'ready');await expect.poll(()=>flashCounts(r.pages)).toEqual([1,1]);await Promise.all(r.pages.map(p=>expect(p.locator('.summit-ready-flash')).toHaveCount(0)));
  await action(r.host,r.hostSession,{type:'focus',index:0});await state(r.host,r.hostSession);await select(r.guest,r.words[0]);await select(r.host,r.words[0]);await phase(r.pages,'ready');expect(await flashCounts(r.pages)).toEqual([1,1]);
  const wrongShows=r.pages.map(p=>p.locator('#summit-wrong-popup').waitFor({state:'visible'}));await r.host.locator('#submit-all').click();await Promise.all(wrongShows);const shown=Date.now();await phase(r.pages,'wrong');await sameGeometry(r.pages,baseline,'wrong');for(const p of r.pages){await expect(p.locator('#summit-wrong-popup')).toHaveText('오답!');await expect(p.locator('#answer-cells')).not.toHaveClass(/is-wrong/);await expect(p.locator('#answer-cells')).not.toHaveAttribute('aria-invalid','true');}
  await Promise.all(r.pages.map(p=>p.locator('#summit-wrong-popup').evaluate(e=>{for(const a of e.getAnimations()){a.pause();a.currentTime=300;}})));await Promise.all([r.host.screenshot({path:info.outputPath('wrong-shared-desktop.png'),animations:'allow'}),r.guest.screenshot({path:info.outputPath('wrong-shared-mobile.png'),animations:'allow'})]);
  await Promise.all(r.pages.map(p=>expect(p.locator('#summit-wrong-popup')).toBeHidden({timeout:1800})));expect(Date.now()-shown).toBeGreaterThan(450);expect(Date.now()-shown).toBeLessThan(1800);
  await action(r.host,r.hostSession,{type:'focus',index:0});await state(r.host,r.hostSession);await phase(r.pages,'wrong');for(const p of r.pages)await expect(p.locator('#summit-wrong-popup')).not.toBeVisible();expect((await state(r.host,r.hostSession)).submitAttempts).toBe(1);
  await action(r.guest,r.guestSession,{type:'answer',index:0,cells:partial});await phase(r.pages,'editing');await sameGeometry(r.pages,baseline,'editing after wrong');await fill(r.host,r.hostSession,r.words,true);await phase(r.pages,'ready');await expect.poll(()=>flashCounts(r.pages)).toEqual([2,2]);
  const completeShows=r.pages.map(p=>p.locator('#completion').waitFor({state:'visible'}));await r.host.locator('#submit-all').click();await Promise.all(completeShows);await phase(r.pages,'complete');await sameGeometry(r.pages,baseline,'complete');for(const p of r.pages)expect(await p.locator('#board .cell.solved').count()).toBeGreaterThan(0);
  await Promise.all(r.pages.map(p=>expect(p.locator('#round-value')).toHaveText('2')));await phase(r.pages,'editing');await sameGeometry(r.pages,baseline,'next round');for(const p of r.pages){await expect(p.locator('#summit-wrong-popup')).not.toBeVisible();expect(await p.locator('#board .cell.solved').count()).toBe(0);}expect(await flashCounts(r.pages)).toEqual([2,2]);
 }finally{await r.close()}
});

test('reduced motion uses static summit states without flash or pulse animation',async({browser})=>{
 const r=await room(browser,{reducedMotion:'reduce'});try{await phase(r.pages,'editing');await fill(r.host,r.hostSession,r.words,false);await phase(r.pages,'ready');expect(await flashCounts(r.pages)).toEqual([0,0]);for(const p of r.pages){expect(await p.locator('.board-panel').evaluate(e=>e.getAnimations({subtree:true}).some(a=>(a.animationName||'').startsWith('summit-')))).toBeFalsy();}
  const wrong=r.pages.map(p=>p.locator('#summit-wrong-popup').waitFor({state:'visible'}));await r.host.locator('#submit-all').click();await Promise.all(wrong);await phase(r.pages,'wrong');for(const p of r.pages){expect(await p.locator('.board-panel').evaluate(e=>e.getAnimations({subtree:true}).some(a=>(a.animationName||'').startsWith('summit-')))).toBeFalsy();await expect(p.locator('#answer-cells')).not.toHaveClass(/is-wrong/);}
 }finally{await r.close()}
});

test('Cross Check keeps its existing wrong feedback without summit decorations',async({browser})=>{
 const r=await room(browser,{mode:'instant'});try{for(const p of r.pages){await expect(p.locator('.board-panel')).not.toHaveAttribute('data-submission-state');await expect(p.locator('#summit-submit-status')).not.toBeVisible();}
  await r.host.locator('#answer').fill('힣');await r.host.locator('#word-submit').click();await expect(r.host.locator('#answer-cells')).toHaveAttribute('aria-invalid','true');await expect(r.host.locator('#summit-wrong-popup')).not.toBeVisible();expect(await flashCounts(r.pages)).toEqual([0,0]);
 }finally{await r.close()}
});
