const{test,expect}=require('@playwright/test');
const{readFileSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..'),origin='http://127.0.0.1:43895';
const read=name=>JSON.parse(readFileSync(path.join(root,'public/tentencross/lexicon',name+'.json'),'utf8'));
const records={korean:read('general'),english:read('english'),수학:read('math'),과학:read('science')};
// Expected eligibility comes from attributed source records, independently of the runtime filter.
function eligible(content,level,subjects=[],semester='all'){
 const selected=(content==='subject'?subjects:[content]).flatMap(subject=>records[subject].filter(w=>w.level===level&&(semester==='all'||w.semesters.includes(Number(semester)))));
 return[...new Map(selected.map(w=>[w.a,w])).values()];
}
async function ready(page){
 await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin!==origin||u.pathname.startsWith('/api/ranking')?route.abort():route.continue()});
 await page.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:sound','off')});
 await page.goto('/tentencross/');await page.locator('#ps-game-intro').waitFor({state:'hidden'});
}
async function launch(page,{mode='instant',size=10,content='korean',level='easy',semester}={}){
 await ready(page);await page.locator(`[name=mode][value=${mode}]`).check();await page.locator(`[name=size][value="${size}"]`).check();
 if(content==='subject'){
  await page.locator('[name=content][value=subject]').check();await expect(page.locator('.subject-sheet')).toBeVisible();
  await page.locator('[name=pick][value=subjects]').check();
  for(const subject of['국어','수학','과학','사회'])await page.locator(`.subject-chips input[value="${subject}"]`).setChecked(['수학','과학'].includes(subject));
  await expect(page.locator('.subject-chips input:checked')).toHaveCount(2);
  await page.locator(`[name=semester][value="${semester}"]`).check();await page.locator('[name=subjectDifficulty][value=normal]').check();await page.locator('.sheet-save').click();
 }else{await page.locator(`[name=content][value=${content}]`).check();await page.locator(`[name=level][value=${level}]`).check();}
 const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/rooms'&&r.request().method()==='POST');
 await page.locator('.play-btn').click();const data=await(await created).json();expect(data.error).toBeUndefined();await expect(page.locator('#game')).toBeVisible();return data;
}
async function action(page,session,action){const response=await page.request.post(`/api/rooms/${session.room.code}/action`,{data:{token:session.player.token,action}});expect(response.ok()).toBeTruthy();return response.json();}
async function close(page,session){if(session){const state=await action(page,session,{type:'leave'});expect(state.phase).toBe('ended');}}
function validBoard(room,pool,size){
 const expected=new Map(pool.map(w=>[w.a,w.q]));expect(room.words.length).toBeGreaterThanOrEqual(({5:3,10:10,20:20})[size]);expect(room.words.length).toBeLessThanOrEqual(({5:6,10:18,20:48})[size]);
 expect(new Set(room.words.map(w=>w.a)).size).toBe(room.words.length);
 for(const word of room.words){expect(expected.get(word.a),`eligible source clue for ${word.a}`).toBe(word.q);expect([...word.a].length).toBeGreaterThanOrEqual(2);expect([...word.a].length).toBeLessThanOrEqual(5);}
}
async function clueFocus(page,word){
 await page.locator(word.d==='a'?'#across':'#down').click();await page.locator('.clue').filter({has:page.getByText(word.q,{exact:true})}).first().click();
 await expect(page.locator('#answer-cells input')).toHaveCount([...word.a].length);await expect(page.locator('#answer-cells input').first()).toBeFocused();await expect(page.locator('#question')).toHaveText(word.q);
}
for(const[mode,content,level]of[['instant','korean','easy'],['submit','english','med']])test(`${mode}: attributed ${content} bank produces eligible 5/10/20 boards and clue focus`,async({browser},info)=>{
 const counts=[];
 for(const size of[5,10,20]){
  const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage();let session;
  try{session=await launch(page,{mode,size,content,level});validBoard(session.room,eligible(content,level),size);await expect(page.locator('#board>button,#board>div')).toHaveCount(size*size);await clueFocus(page,session.room.words.at(-1));counts.push({size,words:session.room.words.length});if(size===20)await page.screenshot({path:info.outputPath(`${mode}-${content}-20.png`),animations:'disabled'});}finally{await close(page,session);await context.close();}
 }
 expect(counts[2].words).toBeGreaterThan(counts[0].words);await info.attach('board-counts',{body:JSON.stringify(counts,null,2),contentType:'application/json'});
});
test('multiple subjects retain selection and semester pools match source eligibility',async({browser},info)=>{
 const pools=['1','2'].map(semester=>eligible('subject','med',['수학','과학'],semester)),sets=pools.map(pool=>new Set(pool.map(w=>w.a)));
 expect([...sets[0]].filter(a=>!sets[1].has(a)).length).toBeGreaterThan(0);expect([...sets[1]].filter(a=>!sets[0].has(a)).length).toBeGreaterThan(0);
 const reports=[];
 for(const[ordinal,semester]of['1','2'].entries()){
  const context=await browser.newContext(),page=await context.newPage();let session;
  try{session=await launch(page,{content:'subject',size:10,semester});expect(session.room.config.subjectConfig).toEqual({mode:'subjects',subjects:['수학','과학'],semester,difficulty:'normal'});expect(session.room.config.level).toBe('med');validBoard(session.room,pools[ordinal],10);
   const runtime=await page.evaluate(async semester=>{const{banks}=await import('/tentencross/data.js');const{subjectPool}=await import('/tentencross/subject-settings.js');return subjectPool(banks,{mode:'subjects',subjects:['수학','과학'],semester,difficulty:'normal'}).map(w=>`${w.a}\u0000${w.q}`).sort();},semester);
   expect(runtime).toEqual(pools[ordinal].map(w=>`${w.a}\u0000${w.q}`).sort());await clueFocus(page,session.room.words[0]);reports.push({semester,poolSize:pools[ordinal].length,board:session.room.words.map(w=>w.a)});
   await page.screenshot({path:info.outputPath(`subjects-semester-${semester}.png`),animations:'disabled'});
  }finally{await close(page,session);await context.close();}
 }
 await info.attach('semester-eligibility',{body:JSON.stringify(reports,null,2),contentType:'application/json'});
});
test('Super Summit partial save stays neutral and completed rounds prefer unseen eligible words',async({page},info)=>{
 let session;
 try{session=await launch(page,{mode:'submit',size:10,level:'med'});const initial=session.room.words;await clueFocus(page,initial[0]);await page.locator('#answer-cells input').first().fill([...initial[0].a][0]);
  const saved=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/action')&&r.request().postDataJSON()?.action?.type==='answer');await page.locator('#word-submit').click();const response=await saved,partial=await response.json();expect(partial.error).toBeUndefined();expect(partial.score).toBe(0);expect(partial.solved).toEqual([]);expect(Object.values(partial.values).filter(Boolean)).toHaveLength(1);await expect(page.locator('#submit-all')).toBeDisabled();await expect(page.locator('#answer-cells')).not.toHaveAttribute('aria-invalid','true');
  for(let index=0;index<initial.length;index++){const state=await action(page,session,{type:'answer',index,cells:[...initial[index].a]});expect(state.error).toBeUndefined();}
  await expect(page.locator('#submit-all')).toBeEnabled();await page.locator('#submit-all').click();await expect(page.locator('#completion')).toBeVisible();await expect(page.locator('#round-value')).toHaveText('2');
  const next=await action(page,session,{type:'heartbeat'});expect(next.round).toBe(2);const pool=eligible('korean','med');expect(pool.length-initial.length).toBeGreaterThanOrEqual(40);validBoard(next,pool,10);expect(next.words.filter(w=>initial.some(before=>before.a===w.a))).toEqual([]);await expect(page.locator('#score')).not.toHaveText('0점');
  await page.screenshot({path:info.outputPath('summit-new-round.png'),animations:'disabled'});await info.attach('successive-rounds',{body:JSON.stringify({first:initial.map(w=>w.a),second:next.words.map(w=>w.a)},null,2),contentType:'application/json'});
 }finally{await close(page,session);}
});
