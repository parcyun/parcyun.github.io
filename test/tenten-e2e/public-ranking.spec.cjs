const{test,expect}=require('@playwright/test');
const key='ps:tenten-cross:local-records:v1';
const record={id:'local-round',profileId:'alice',nickname:'앨리스',score:1200,elapsedMs:60000,playedAt:1700000000000,mode:'instant',content:'korean',level:'easy',maxCombo:8,attempts:0,receipt:{id:'receipt-id',token:'rank-only-token'},submitted:false};
const rival={id:'public-rival',nickname:'공개 플레이어',score:2000,elapsedMs:60000,playedAt:1700000000000,mode:'instant',content:'korean',level:'easy',maxCombo:8,attempts:0};
async function setup(page,{legacy=false,failLoad=false,failSubmit=false,width=1280}={}){
 const calls=[];let submitted=false;
 await page.setViewportSize({width,height:width===320?568:900});
 await page.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:43892'?route.continue():route.abort());
 await page.route('**/api/rankings*',async route=>{const req=route.request();if(req.method()==='POST'){calls.push(req.postDataJSON());if(failSubmit)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'제출 서버에 연결할 수 없어요.'})});submitted=true;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({record:{...record,id:'public-alice'},rank:2})});}if(failLoad)return route.fulfill({status:503,contentType:'application/json',body:'{}'});const u=new URL(req.url()),mode=u.searchParams.get('mode');await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rows:mode==='instant'?[rival,...(submitted?[{...record,id:'public-alice'}]:[])]:[]})});});
 await page.goto('/__fixture__/');await page.evaluate(({record,key,legacy})=>{const r={...record};if(legacy)delete r.receipt;localStorage.setItem(key,JSON.stringify([r]));window.psGameCommentIdentity=()=>({id:'alice',name:'앨리스'});},{record,key,legacy});
 await page.evaluate(async key=>{const{openTenTenRanking}=await import('/tentencross/ranking-ui.js');openTenTenRanking({initialConfig:{mode:'instant',content:'korean',level:'easy'},records:()=>JSON.parse(localStorage.getItem(key))});},key);
 await expect(page.locator('.tenten-ranking')).toBeVisible();return calls;
}
test('verified receipt submits explicitly, public list refreshes and submitted row flashes',async({page})=>{
 const calls=await setup(page);await expect(page.locator('tbody')).toContainText('공개 플레이어');await expect(page.locator('tbody')).not.toContainText('앨리스');const pending=page.locator('.ranking-pending');await expect(pending).toContainText('앨리스·점수·소요 시간이 공개됩니다');const submit=pending.getByRole('button',{name:'기록 제출',exact:true});await expect(submit).toBeEnabled();await submit.click();await expect(pending).toBeHidden();await expect(page.locator('.ps-best-record-score strong')).toHaveText('2위');await expect(page.locator('.ps-last-ranking')).toContainText('마지막 제출 기록');await expect(page.locator('.ranking-affiliation').first()).not.toBeEmpty();await expect(page.locator('.gg-ranking-award')).toBeVisible();await expect(page.locator('tbody')).toContainText('앨리스');await expect(page.locator('.ps-submitted-row')).toHaveCount(1);expect(calls).toEqual([{receiptId:'receipt-id',token:'rank-only-token',consent:true}]);const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0],key);expect(saved).toMatchObject({submitted:true,publicRecordId:'public-alice',submittedRank:2});expect(calls[0]).not.toHaveProperty('score');
});
test('legacy local records remain personal and have no enabled public submission',async({page})=>{
 const calls=await setup(page,{legacy:true});await expect(page.locator('.ps-best-record-score>b')).toHaveText('1,200점');await expect(page.locator('.ranking-pending')).toBeVisible();await expect(page.locator('.ranking-pending button')).toBeDisabled();await expect(page.locator('.ranking-pending')).toContainText('서버 검증이 없는 이전 로컬 기록');await expect(page.locator('tbody')).not.toContainText('앨리스');expect(calls).toEqual([]);
});
test('public fetch failure never fabricates local scores as public rows',async({page})=>{
 await setup(page,{failLoad:true});await expect(page.locator('tbody')).toContainText('공개 랭킹을 불러오지 못했어요');await expect(page.locator('tbody')).not.toContainText('앨리스');await expect(page.locator('.ps-best-record-score>b')).toHaveText('1,200점');
});
test('submission error keeps the record pending and allows retry',async({page})=>{
 await setup(page,{failSubmit:true});await page.locator('.ranking-pending button').click();await expect(page.locator('.ranking-pending [role=status]')).toContainText('제출 서버에 연결할 수 없어요');await expect(page.locator('.ranking-pending button')).toBeEnabled();expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0].submitted,key)).toBe(false);
});
test('mobile pending control stays discoverable without horizontal clipping',async({page})=>{
 await setup(page,{width:320});await expect(page.locator('tbody')).toContainText('공개 플레이어');await page.waitForFunction(()=>!document.querySelector('.tenten-ranking').getAnimations().some(a=>a.playState==='running'));const check=await page.evaluate(()=>{const d=document.querySelector('.tenten-ranking'),p=d.querySelector('.ranking-pending'),b=p.querySelector('button'),r=b.getBoundingClientRect();return{dialogFits:d.scrollWidth<=d.clientWidth,pendingFits:p.scrollWidth<=p.clientWidth,buttonVisible:r.top>=0&&r.bottom<=innerHeight,tableHeight:d.querySelector('.ranking-scroll').clientHeight}});expect(check.dialogFits).toBe(true);expect(check.pendingFits).toBe(true);expect(check.buttonVisible).toBe(true);expect(check.tableHeight).toBeGreaterThanOrEqual(50);await page.locator('.tenten-ranking').evaluate(d=>d.scrollTop=d.scrollHeight);expect(await page.locator('.ps-best-record-score').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight)).toBe(true);await page.screenshot({path:__dirname+'/public-ranking-mobile.png',animations:'disabled'});
});
test('show more preserves ties and refresh resets the list on mobile',async({page})=>{
 await setup(page,{width:320});
 await expect(page.locator('tbody')).toContainText('공개 플레이어');
 const rows=Array.from({length:42},(_,i)=>({...rival,id:'r'+i,score:2000-(i===20?19:i)}));
 await page.route('**/api/rankings?*',route=>route.fulfill({json:{rows}}));
 const refresh=page.getByRole('button',{name:'기록 새로고침'});
 await refresh.click();
 const list=page.locator('tbody tr'),more=page.locator('.ranking-more');
 await expect(list).toHaveCount(20);
 await more.click();
 await expect(list).toHaveCount(40);
 await expect(list.nth(20).locator('td').first()).toHaveText('20');
 await expect(list.nth(21).locator('td').first()).toHaveText('22');
 await more.click();
 await expect(list).toHaveCount(42);
 await expect(more).toBeHidden();
 expect(await page.locator('.ranking-scroll').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await refresh.click();
 await expect(list).toHaveCount(20);
 await page.locator('[data-value="submit"]').click();
 await expect(page.locator('thead')).toContainText('제출 횟수');
 await expect(more).toBeHidden();
});
test('retry reloads public records without reopening the sheet',async({page})=>{
 await setup(page,{failLoad:true});
 await expect(page.locator('.ranking-retry')).toBeVisible();
 await page.route('**/api/rankings?*',route=>route.fulfill({json:{rows:[rival]}}));
 await page.locator('.ranking-retry').click();
 await expect(page.locator('tbody')).toContainText('공개 플레이어');
});
test('expired high score cannot block a valid submission',async({page})=>{
 const calls=await setup(page);
 await page.evaluate(({key,record})=>{
  const old={...record,id:'expired',score:5000,receipt:{id:'old-id',token:'expired',expiresAt:Date.now()-1000}};
  localStorage.setItem(key,JSON.stringify([old,record]));
  window.dispatchEvent(new Event('tenten-records-updated'));
 },{key,record});
 await expect(page.locator('.ranking-pending strong')).toContainText('1,200점');
 await page.locator('.ranking-pending button').click();
 await expect(page.locator('.ranking-pending')).toContainText('제출 기한');
 expect(calls.map(c=>c.receiptId)).toEqual(['receipt-id']);
});
