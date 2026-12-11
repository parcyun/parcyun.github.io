const{test,expect}=require('@playwright/test');
test.afterEach(async({page},info)=>{await info.attach('diagnostics',{body:JSON.stringify(await page.evaluate(()=>({events:window.events,state:[...document.querySelectorAll('audio')].map(a=>({time:a.currentTime,duration:a.duration,paused:a.paused,ended:a.ended,src:a.src,seekable:[...Array(a.seekable.length)].map((_,i)=>[a.seekable.start(i),a.seekable.end(i)])}))})),null,2),contentType:'application/json'});});
async function harness(page,{natural=false}={}){
 // The local static fixture lacks byte ranges; provide the original MP3 bytes with seek support.
 await page.route('**/tentencross/audio/*.mp3',async route=>{const fs=require('node:fs'),path=require('node:path'),body=fs.readFileSync(path.resolve(__dirname,'../../public',new URL(route.request().url()).pathname.slice(1))),range=route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);if(!range)return route.fulfill({contentType:'audio/mpeg',headers:{'accept-ranges':'bytes'},body});const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),body.length-1):body.length-1;await route.fulfill({status:206,contentType:'audio/mpeg',headers:{'accept-ranges':'bytes','content-range':`bytes ${start}-${end}/${body.length}`},body:body.subarray(start,end+1)});});
 await page.route('**/music-harness',route=>route.fulfill({contentType:'text/html',body:'<button id="start">Start</button><audio id="audio" preload="none"></audio>'}));
 if(natural)await page.route('**/audio/playlist.json',async route=>{const response=await route.fetch(),data=await response.json();for(const t of data.tracks)delete t.loopEnd;await route.fulfill({json:data});});
 await page.goto('/music-harness');await page.evaluate(async()=>{window.events=[];const a=document.querySelector('audio');for(const type of['loadstart','loadedmetadata','seeking','seeked','play','playing','pause','ended','error','emptied'])a.addEventListener(type,()=>events.push({type,src:a.currentSrc,time:a.currentTime,paused:a.paused,ready:a.readyState}));const{createMusicPlayer}=await import('/tentencross/music.js');window.music=createMusicPlayer(a);document.querySelector('button').onclick=()=>music.start();});await page.locator('button').click();await expect.poll(()=>page.locator('audio').evaluate(a=>!a.paused&&a.readyState>=2)).toBeTruthy();
}
for(const natural of[false,true])test(`actual MP3 advances five tracks via ${natural?'native ended':'loopEnd'}`,async({page},info)=>{await harness(page,{natural});const seen=[];for(let i=0;i<5;i++){const current=await page.locator('audio').evaluate(a=>({src:a.src,title:a.dataset.track,time:a.currentTime}));seen.push(current.title);await page.locator('audio').evaluate(async(a,natural)=>{if(a.readyState<1)await new Promise(resolve=>a.addEventListener('loadedmetadata',resolve,{once:true}));a.currentTime=a.duration-(natural ? .12 : .7);},natural);await expect.poll(()=>page.locator('audio').evaluate(a=>a.src)).not.toBe(current.src);await expect.poll(()=>page.locator('audio').evaluate(a=>!a.paused&&a.readyState>=2&&a.currentTime<3)).toBeTruthy();}
 expect(new Set(seen).size).toBe(5);expect(await page.evaluate(()=>events.filter(e=>e.type==='loadstart').length)).toBe(6);await info.attach('audio-events',{body:JSON.stringify(await page.evaluate(()=>events),null,2),contentType:'application/json'});
});

test('one boundary advances once; disabling during metadata load stays silent and resumes',async({page})=>{
 await harness(page);const before=await page.locator('audio').evaluate(a=>a.src);
 await page.route('**/tentencross/audio/*.mp3',async route=>{await new Promise(resolve=>setTimeout(resolve,150));await route.fallback();});
 await page.evaluate(()=>{music.next();document.querySelector('audio').dispatchEvent(new Event('ended'));document.querySelector('audio').dispatchEvent(new Event('timeupdate'));music.setEnabled(false);});
 await expect.poll(()=>page.locator('audio').evaluate(a=>a.src)).not.toBe(before);await page.waitForTimeout(300);await expect.poll(()=>page.locator('audio').evaluate(a=>a.paused)).toBeTruthy();
 expect(await page.evaluate(()=>events.filter(e=>e.type==='loadstart').length)).toBe(2);
 await page.evaluate(()=>music.setEnabled(true));await expect.poll(()=>page.locator('audio').evaluate(a=>!a.paused&&a.readyState>=2)).toBeTruthy();const src=await page.locator('audio').evaluate(a=>a.src);await page.evaluate(()=>{music.start();music.start();});expect(await page.locator('audio').evaluate(a=>a.src)).toBe(src);
});

for(const mode of['instant','submit'])test(`${mode}: BGM continues through two round celebrations and sound toggle`,async({page})=>{
 let session;let writes=0;
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!=='http://127.0.0.1:43895')return route.abort();if(u.pathname.startsWith('/api/rank')&&route.request().method()==='POST'){writes++;return route.fulfill({status:403,json:{error:'Local music QA does not publish records'}});}return route.continue();});
 await page.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:sound','on');});await page.goto('/tentencross/');await page.locator('#ps-game-intro').waitFor({state:'hidden'});
 await page.evaluate(()=>{window.events=[];const a=document.querySelector('#bgm');for(const type of['playing','pause','ended','error','loadstart'])a.addEventListener(type,()=>events.push({type,time:a.currentTime,src:a.src}));});
 try{
  await page.locator(`[name=mode][value=${mode}]`).check();await page.locator('[name=size][value="5"]').check();const created=page.waitForResponse(r=>r.url().endsWith('/api/rooms')&&r.request().method()==='POST');await page.locator('.play-btn').click();session=await(await created).json();await expect(page.locator('#game')).toBeVisible();await expect.poll(()=>page.locator('#bgm').evaluate(a=>!a.paused&&a.readyState>=2)).toBeTruthy();
  const first=await page.locator('#bgm').evaluate(a=>({src:a.src,time:a.currentTime}));
  const action=async action=>{const response=await page.request.post(`/api/rooms/${session.room.code}/action`,{data:{token:session.player.token,action}});expect(response.ok()).toBeTruthy();return response.json();};
  for(let round=1;round<=2;round++){
   const state=await action({type:'heartbeat'});for(let index=0;index<state.words.length;index++)await action({type:'answer',index,cells:[...state.words[index].a]});if(mode==='submit')await action({type:'submitAll'});
   await expect(page.locator('#round-value')).toHaveText(String(round+1),{timeout:12000});await expect.poll(()=>page.locator('#bgm').evaluate(a=>!a.paused&&a.readyState>=2)).toBeTruthy();
  }
  const after=await page.locator('#bgm').evaluate(a=>({src:a.src,time:a.currentTime}));expect(after.src).toBe(first.src);expect(after.time).toBeGreaterThan(first.time);expect(await page.evaluate(()=>events.filter(e=>e.type==='pause'))).toEqual([]);
  await page.locator('#end-game').click();await expect(page.locator('.ps-game-result')).toBeVisible();await page.locator('.ps-game-result .actions button').last().click();await expect(page.locator('#onboarding')).toBeVisible();
  await page.locator('#sound-toggle').click();await expect.poll(()=>page.locator('#bgm').evaluate(a=>a.paused)).toBeTruthy();const stopped=await page.locator('#bgm').evaluate(a=>a.currentTime);await page.waitForTimeout(250);expect(await page.locator('#bgm').evaluate(a=>a.currentTime)).toBeCloseTo(stopped,1);
  await page.locator('#sound-toggle').click();await expect.poll(()=>page.locator('#bgm').evaluate(a=>!a.paused&&a.currentTime>0)).toBeTruthy();expect(await page.evaluate(()=>localStorage.getItem('ps:tenten:sound'))).toBe('on');
 }finally{if(session)await page.request.post(`/api/rooms/${session.room.code}/action`,{data:{token:session.player.token,action:{type:'leave'}}});expect(writes).toBeLessThanOrEqual(2);}
});
