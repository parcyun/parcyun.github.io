import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const base=process.env.E2E_BASE_URL||'http://127.0.0.1:4186';
const output=process.env.E2E_ARTIFACT_DIR||'/Users/parcyun/Downloads/Codex/verification/geo-world-issues/live-release-20261203';
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal']});
const results=[];
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:568}]){
  const page=await browser.newPage({viewport});
  await page.goto(base+'/world-map/');
  await page.getByRole('button',{name:'시작하기',exact:true}).click();
  await page.locator('.guide-shade').waitFor({state:'hidden'});
  if(viewport.width<761)await page.locator('.geo-mobile-dock').getByRole('button',{name:'설정 메뉴',exact:true}).click();
  const initialCollapsed=await page.locator('.tools-fixed').evaluate(e=>e.classList.contains('collapsed'));
  await page.locator('.geo-world-tools>button').click();
  await page.waitForFunction(()=>document.querySelectorAll('.geo-issue-marker').length===100);
  const categories=['climate','forest','water','poverty','peace','rights','health'];
  for(let i=0;i<7;i++){
   await page.locator('.geo-issue-key-item').nth(i).click();
   await page.waitForFunction(category=>[...document.querySelectorAll('.geo-issue-marker')].every(e=>e.dataset.category===category||getComputedStyle(e).display==='none'),categories[i]);
   assert.equal(await page.locator('.geo-issue-key-item').nth(i).getAttribute('aria-pressed'),'true');
   if(i===0&&viewport.width===1440)await page.screenshot({path:path.join(output,'issues-category.png')});
  }
  await page.locator('.geo-issue-key-item').nth(6).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.geo-issue-marker')].some(e=>e.dataset.category==='climate'&&e.getBoundingClientRect().width&&+getComputedStyle(e).opacity>.9));
  if(viewport.width===1440)await page.screenshot({path:path.join(output,'issues-overview.png')});
  await page.waitForFunction(()=>[...document.querySelectorAll('.geo-issue-marker')].some(e=>e.getBoundingClientRect().width&&+getComputedStyle(e).opacity>.9));
  const id=await page.evaluate(()=>[...document.querySelectorAll('.geo-issue-marker')].find(e=>e.getBoundingClientRect().width&&+getComputedStyle(e).opacity>.9).dataset.issue);
  const markerBox=await page.locator(`.geo-issue-marker[data-issue="${id}"]`).boundingBox();
  await page.mouse.click(markerBox.x+markerBox.width/2,markerBox.y+markerBox.height/2);
  const reader=page.locator('.geo-issue-reader');await reader.waitFor();
  await reader.evaluate(e=>Promise.all(e.getAnimations().map(animation=>animation.finished)));
  const rect=await reader.boundingBox(),footer=await page.locator('.ps-brand-fixed').boundingBox();assert(rect.y>=(viewport.width<761?110:74)&&rect.y<=(viewport.width<761?114:78));assert(rect.x>=0&&rect.x+rect.width<=viewport.width);assert(rect.y+rect.height<=footer.y-10);assert.equal(await page.locator('#ps-footer-root').evaluate(e=>getComputedStyle(e).visibility),'visible');
  assert.equal(await page.locator('.right-stack').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  const pill=await page.locator('.geo-issue-mode-pill').boundingBox();assert(pill.x<=21);
  assert.equal(await reader.locator('.geo-issue-photo-track img').count(),5);assert.equal(await reader.locator('.geo-issue-real-infographic').count(),5);
  if(viewport.width===1440)await page.screenshot({path:path.join(output,'issues-detail.png')});
  for(const [name,selector]of [['다음 사진','.geo-issue-photos'],['다음 인포그래픽','.geo-issue-infographics']]){
   for(let i=2;i<=5;i++){await page.getByRole('button',{name,exact:true}).click();await page.waitForFunction(({selector,i})=>document.querySelector(selector+' .geo-issue-carousel-head span').textContent===`${i} / 5`,{selector,i});}
  }
  await page.waitForFunction(()=>[...document.querySelectorAll('.geo-issue-reader img')].every(x=>x.complete&&x.naturalWidth>0));
  const overflow=await reader.locator('.geo-issue-reader-scroll').evaluate(e=>e.scrollWidth>e.clientWidth);assert.equal(overflow,false);
  await page.waitForFunction(()=>[...document.querySelectorAll('.geo-issue-carousel')].every(e=>Math.abs(e.scrollLeft-4*e.clientWidth)<2));
  await reader.locator('.geo-issue-real-infographic').last().scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(output,`issues-graphics-${viewport.width}.png`)});
  await page.getByRole('button',{name:'지구촌 문제 뷰 닫기',exact:true}).click();
  await reader.waitFor({state:'hidden'});await page.waitForFunction(()=>[...document.querySelectorAll('.geo-issue-marker')].every(e=>getComputedStyle(e).display==='none'));
  assert.equal(await page.locator('.tools-fixed').evaluate(e=>e.classList.contains('collapsed')),initialCollapsed);
  results.push({viewport,id,passed:true,checks:['100 markers','7 filters','left exit','card below top menu and above footer','continent tools hidden','5 photos and graphics load','carousel navigation','no horizontal overflow','exit restores tools']});
  await page.close();
 }
}finally{await browser.close();await fs.writeFile(path.join(output,'e2e-results.json'),JSON.stringify(results,null,2));}
console.log(JSON.stringify(results));
