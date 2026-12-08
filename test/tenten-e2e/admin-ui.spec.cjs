const {test,expect}=require('@playwright/test');
// These tests use a local-only session marker and mocked RPCs. No real admin credential or remote write is used.
const modes=['page','resources','works','components','reviews','feedback'];
async function fixtures(page){
 const calls=[];
 let reviewStatus='pending',feedbackStatus='pending';
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin==='http://127.0.0.1:43894')return route.continue();
  if(!url.pathname.startsWith('/rest/v1/'))return route.abort();
  const fn=url.pathname.split('/').pop();
  let payload=[];
  if(fn==='admin_set_review_status'){calls.push({fn,args:request.postDataJSON()});reviewStatus=request.postDataJSON().p_status;}
  if(fn==='admin_set_feedback_status'){calls.push({fn,args:request.postDataJSON()});feedbackStatus=request.postDataJSON().p_status;}
  if(fn==='admin_list_reviews')payload=[
   {id:1,rating:5,body:'텐텐크로스 리뷰 테스트',service_key:'tentencross',status:reviewStatus,like_count:2,created_at:'2026-12-08T00:00:00Z'},
   {id:2,rating:4,body:'지오웹 리뷰 테스트',service_key:'geoweb',status:'published',like_count:0,created_at:'2026-12-07T00:00:00Z'},
  ];
  if(fn==='admin_list_feedback')payload=[
   {id:3,body:'텐텐크로스 개선 요청 테스트',source_path:'/tentencross/',service_key:'tentencross',status:feedbackStatus,like_count:1,created_at:'2026-12-08T00:00:00Z'},
   {id:4,body:'지오웹 개선 요청 테스트',source_path:'/world-map/',service_key:'geoweb',status:'published',like_count:0,created_at:'2026-12-07T00:00:00Z'},
  ];
  await route.fulfill({contentType:'application/json',body:JSON.stringify(payload)});
 });
 return calls;
}
async function session(page){await page.addInitScript(()=>sessionStorage.setItem('ps_admin_pw','local-ui-fixture-only'));}
for(const width of [1280,390]){
 test(`login layout and labels ${width}`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});await fixtures(page);await page.goto('/admin/');
  await expect(page.getByLabel('관리자 비밀번호')).toBeVisible();
  const card=await page.locator('.al').boundingBox();expect(card.x).toBeGreaterThanOrEqual(16);expect(card.x+card.width).toBeLessThanOrEqual(width-16);
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(245, 245, 247)');
  await page.screenshot({path:testInfo.outputPath('login.png'),fullPage:true});
 });
 for(const mode of modes)test(`${mode} layout ${width}`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});await fixtures(page);await session(page);await page.goto(`/admin/components/?mode=${mode}`);
  await expect(page.locator('.cs-shell')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  expect(await page.locator('.cs-pages button').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44))).toBeTruthy();
  if(mode==='feedback'){
   await expect(page.locator('.fa-post')).toHaveCount(2);
   await expect(page.locator('.fa-post').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
   await expect(page.locator('.fa-body').first()).toHaveCSS('color','rgb(48, 48, 56)');
  }
  await page.screenshot({path:testInfo.outputPath(`${mode}.png`),fullPage:true});
 });
}
for(const mode of ['reviews','feedback'])test(`${mode} filter and approve use existing RPC`,async({page})=>{
 const calls=await fixtures(page);await session(page);await page.goto(`/admin/components/?mode=${mode}`);
 const row=page.locator(mode==='reviews'?'.cs-data-row':'.fa-post');await expect(row).toHaveCount(2);
 await page.getByLabel('서비스',{exact:true}).selectOption('tentencross');await expect(row).toHaveCount(1);await expect(row).toContainText('텐텐크로스');await expect(row).not.toContainText('지오웹');
 await row.getByRole('button',{name:mode==='reviews'?'승인':'공개 승인',exact:true}).click();
 await expect.poll(()=>calls.length).toBe(1);expect(calls[0].fn).toBe(mode==='reviews'?'admin_set_review_status':'admin_set_feedback_status');expect(calls[0].args.p_status).toBe('published');
 await page.getByLabel('서비스',{exact:true}).selectOption('works');await expect(row).toHaveCount(0);await expect(page.getByText(mode==='reviews'?'선택한 서비스의 리뷰가 없습니다.':'선택한 서비스의 개선 요청이 없습니다.')).toBeVisible();
});
for(const mode of ['resources','works'])test(`${mode} add dialog opens and cancels`,async({page})=>{
 await fixtures(page);await session(page);await page.setViewportSize({width:390,height:844});await page.goto(`/admin/components/?mode=${mode}`);
 await page.getByRole('button',{name:mode==='resources'?'＋ 자료 추가':'＋ Work 추가',exact:true}).click();
 await expect(page.locator('.rem-card')).toBeVisible();expect(await page.locator('.rem-card').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBeTruthy();
 await page.locator('.rem-card').getByRole('button',{name:'취소',exact:true}).click();await expect(page.locator('.rem-card')).toHaveCount(0);
});
