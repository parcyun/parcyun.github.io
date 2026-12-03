import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.E2E_BASE_URL||'http://127.0.0.1:4186';
const output=process.env.E2E_ARTIFACT_DIR||'/Users/parcyun/Downloads/Codex/verification/geo-world-issues/photo-review-20261203/footer';
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal']});
const results=[];
try{
 for(const viewport of [{width:1440,height:900},{width:1024,height:600},{width:390,height:844},{width:320,height:568}]){
  const page=await browser.newPage({viewport});
  await page.goto(base+'/world-map/');
  await page.getByRole('button',{name:'시작하기',exact:true}).click();
  await page.locator('.guide-shade').waitFor({state:'hidden'});
  if(base.includes('127.0.0.1')){
   // The production counter intentionally skips localhost. Reproduce its floating footprint.
   await page.evaluate(()=>{const el=document.createElement('div');el.className='ps-visits-float';el.textContent='오늘 12 전체 12,345';Object.assign(el.style,{position:'fixed',left:'var(--ps-brand-left,16px)',bottom:'calc(var(--ps-footer-h,0px) + var(--ps-brand-h,30px) + 18px)',height:'48px',background:'#111',color:'#fff',zIndex:'80'});document.body.append(el);document.documentElement.style.setProperty('--ps-visits-h',el.getBoundingClientRect().height+'px');});
  }
  await page.locator('.ps-visits-float').waitFor({state:'visible'});
  if(viewport.width<761)await page.locator('.geo-mobile-dock').getByRole('button',{name:'설정 메뉴',exact:true}).click();
  await page.locator('.geo-world-tools>button').click();
  await page.waitForFunction(()=>document.querySelectorAll('.geo-issue-marker').length===100);
  await page.locator('.geo-issue-marker[data-issue="am-sd-aid-pipeline"]').focus();
  await page.locator('.geo-issue-marker[data-issue="am-sd-aid-pipeline"]').press('Enter');
  const reader=page.locator('.geo-issue-reader');await reader.waitFor();
  await reader.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  const card=await reader.boundingBox(),counter=await page.locator('.ps-visits-float').boundingBox(),footer=await page.locator('.ps-brand-fixed').boundingBox();
  assert(card.y+card.height<=counter.y-11,JSON.stringify({viewport,card,counter}));
  assert(card.y+card.height<=footer.y-11);
  assert.equal(await page.locator('.ps-visits-float').evaluate(el=>getComputedStyle(el).visibility),'visible');
  await page.screenshot({path:`${output}/footer-${viewport.width}.png`});
  results.push({viewport,counterGap:counter.y-card.y-card.height,footerGap:footer.y-card.y-card.height,passed:true});
  await page.close();
 }
}finally{await browser.close();await fs.writeFile(output+'/results.json',JSON.stringify(results,null,2));}
console.log(JSON.stringify(results));
