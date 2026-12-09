const{test,expect}=require('@playwright/test');
const app=process.env.TENTEN_TEST_URL||'http://127.0.0.1:43895',api=process.env.TENTEN_API_URL||new URL(app).origin;
const origins=[new URL(app).origin,new URL(api).origin];
async function setup(page){
 const sessions=[],errors=[];let publicWrites=0;
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin===new URL(api).origin&&url.pathname==='/api/rankings'&&request.method()==='POST'){publicWrites++;return route.abort();}if(!origins.includes(url.origin))return route.abort();return route.continue();});
 await page.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:sound','off');});
 await page.goto('/tentencross/');await page.locator('#ps-game-intro').waitFor({state:'hidden'});await expect(page.locator('.play-btn')).toBeEnabled();
 async function created(button){const pending=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/rooms'&&response.request().method()==='POST');await button.click();const session=await(await pending).json();expect(session.error).toBeUndefined();sessions.push(session);await expect(page.locator('#game')).toBeVisible();return session;}
 async function start(mode,expert=false){await page.locator(`[name=mode][value=${mode}]`).check();await page.locator('[name=size][value="5"]').check();await page.locator(`[name=level][value=${expert?'expert':'easy'}]`).check();return created(page.locator('.play-btn'));}
 async function action(session,action){const response=await page.request.post(new URL(`/api/rooms/${session.room.code}/action`,api).href,{data:{token:session.player.token,action}});expect(response.ok()).toBeTruthy();return response.json();}
 async function close(){for(const session of sessions){const response=await fetch(new URL(`/api/rooms/${session.room.code}/action`,api),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:session.player.token,action:{type:'leave'}}),signal:AbortSignal.timeout(10000)});const body=await response.json();if(response.ok)expect(body.phase).toBe('ended');else expect(body.error).toMatch(/진행 중인 게임을 찾을 수 없습니다/);}expect(publicWrites).toBe(0);expect(errors).toEqual([]);}
 return{start,created,action,close};
}
const elapsedText=async page=>page.locator('.ps-game-result .stat-mini').filter({has:page.getByText('소요 시간',{exact:true})}).locator('.v').innerText();
const seconds=text=>{expect(text).toMatch(/^\d{2,}:\d{2}$/);const[m,s]=text.split(':').map(Number);return m*60+s;};
async function resultFits(page){const fit=await page.locator('.ps-game-result').evaluate(card=>{const dialog=card.closest('dialog'),r=dialog.getBoundingClientRect(),buttons=[...card.querySelectorAll('.actions button')].map(e=>e.getBoundingClientRect());return{horizontal:dialog.scrollWidth<=dialog.clientWidth+1,left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight,buttons:buttons.map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom}))};});expect(fit.horizontal).toBeTruthy();expect(fit.left).toBeGreaterThanOrEqual(-1);expect(fit.right).toBeLessThanOrEqual(fit.viewportWidth+1);expect(fit.top).toBeGreaterThanOrEqual(-1);for(const button of fit.buttons){expect(button.left).toBeGreaterThanOrEqual(fit.left-1);expect(button.right).toBeLessThanOrEqual(fit.right+1);expect(button.bottom).toBeLessThanOrEqual(fit.viewportHeight+1);}}
for(const mode of['instant','submit']){
 test(`${mode}: full round, result statistics, retry and ranking`,async({page},info)=>{
  const qa=await setup(page);try{
   const session=await qa.start(mode),words=session.room.words;
   await expect(page.locator('#combo-hud'))[mode==='instant'?'toBeVisible':'toBeHidden']();await expect(page.locator('#round-value')).toHaveText('1');
   if(mode==='instant'){await page.locator('#answer').fill('힣');await page.locator('#word-submit').click();await expect(page.locator('#answer-cells')).toHaveAttribute('aria-invalid','true');await page.locator('#hint').click();await expect(page.locator('#message')).toContainText('50%');}
   await page.locator('#answer').fill(words[0].a);const entered=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/action')&&response.request().postDataJSON()?.action?.type==='answer');await page.locator('#answer-cells input').last().press('Enter');const saved=await(await entered).json();expect(saved.error).toBeUndefined();if(mode==='submit'){await expect(page.locator('#score')).toHaveText('0점');await expect(page.locator('#answer-cells')).not.toHaveAttribute('aria-invalid','true');}
   for(let index=1;index<words.length;index++)expect((await qa.action(session,{type:'answer',index,cells:[...words[index].a]})).error).toBeUndefined();
   if(mode==='submit'){await expect(page.locator('#submit-all')).toBeEnabled();await page.locator('#submit-all').click();}
   await expect(page.locator('#round-value')).toHaveText('2',{timeout:12000});await expect(page.locator('#score')).not.toHaveText('0점');
   const before=await qa.action(session,{type:'heartbeat'});await page.locator('#end-game').click();await expect(page.locator('.ps-game-result')).toBeVisible();const result=page.locator('.ps-game-result');await expect(result).toContainText('최대 라운드');await expect(result).toContainText('맞춘 단어 수');if(mode==='submit')await expect(result).not.toContainText('최대 콤보');
   const elapsed=seconds(await elapsedText(page)),expected=Math.floor((before.serverNow-before.started)/1000);expect(elapsed).toBeGreaterThanOrEqual(Math.max(0,expected-1));expect(elapsed).toBeLessThanOrEqual(expected+3);await resultFits(page);await page.screenshot({path:info.outputPath(`${mode}-result.png`),animations:'disabled'});
   const retry=await qa.created(result.getByRole('button',{name:'다시하기',exact:true}));expect(retry.room.code).not.toBe(session.room.code);await expect(page.locator('#round-value')).toHaveText('1');await expect(page.locator('#score')).toHaveText('0점');expect(seconds(await page.locator('#timer').innerText())).toBeLessThanOrEqual(3);
   await page.locator('#end-game').click();await expect(result).toBeVisible();await result.getByRole('button',{name:'랭킹',exact:true}).click();await expect(page.locator('.tenten-ranking')).toBeVisible();await page.locator('.ranking-close').click();await expect(page.locator('#onboarding')).toBeVisible();
  }finally{await qa.close();}
 });
 test(`${mode}: expert naturally times out and retries with a fresh clock`,async({page},info)=>{
  const qa=await setup(page);try{await qa.start(mode,true);const started=Date.now();await expect(page.locator('#deadline')).toContainText('초');await expect(page.locator('.ps-game-result')).toBeVisible({timeout:12000});expect(Date.now()-started).toBeGreaterThan(3000);await expect(page.locator('.ps-game-result')).toContainText('최대 라운드');if(mode==='submit')await expect(page.locator('.ps-game-result')).not.toContainText('최대 콤보');const elapsed=seconds(await elapsedText(page));expect(elapsed).toBeGreaterThanOrEqual(4);expect(elapsed).toBeLessThanOrEqual(12);await resultFits(page);await page.screenshot({path:info.outputPath(`${mode}-timeout.png`),animations:'disabled'});await qa.created(page.locator('.ps-game-result').getByRole('button',{name:'다시하기',exact:true}));await expect(page.locator('#round-value')).toHaveText('1');await expect(page.locator('#deadline')).toContainText('초');await page.locator('#end-game').click();await expect(page.locator('.ps-game-result')).toBeVisible();}finally{await qa.close();}
 });
}
