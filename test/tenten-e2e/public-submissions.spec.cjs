const{test,expect}=require('@playwright/test');
const ORIGIN='http://127.0.0.1:43894';
async function fixture(context){
 const calls=[];
 await context.addInitScript(()=>{localStorage.setItem('ps:tenten:onboarding:v0.4.0','seen');localStorage.setItem('ps:tenten:guide:v0.4.0','seen')});
 // Canonical review links load the local built artifact, never production HTML.
 await context.route('https://parcyun.github.io/**',async route=>{const url=new URL(route.request().url());const response=await context.request.get(ORIGIN+url.pathname+url.search);await route.fulfill({response});});
 // All backend traffic is isolated. No anonymous reviews, requests or visits
 // reach production, including incidental footer/profile configuration reads.
 await context.route(/https:\/\/[^/]+\.(?:supabase\.co|run\.app)\//,async route=>{
  const r=route.request(),rpc=r.url().split('/rpc/')[1]?.split('?')[0];let body;try{body=r.postDataJSON()}catch{}
  if(rpc)calls.push({rpc,body});
  let result=[];
  if(rpc==='submit_review'||rpc==='submit_feedback')result={ok:true,id:'fixture'};
  if(rpc==='list_feedback')result=[];
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},body:JSON.stringify(result)});
 });
 return calls;
}
async function home(page){await page.goto('/tentencross/');await expect(page.locator('.play-btn')).toBeEnabled();await expect(page.locator('#ps-game-intro')).toBeHidden();}
test('TenTen footer opens scoped review and submits exact service identity',async({page,context})=>{
 const calls=await fixture(context);await home(page);
 const link=page.locator('.ps-brand-review');await expect(link).toHaveAttribute('href','https://parcyun.github.io/reviews/?service=tentencross&source=tentencross');
 await link.click();await expect(page).toHaveURL('https://parcyun.github.io/reviews/?service=tentencross&source=tentencross');
 await expect(page.locator('[data-review-composer-title]')).toHaveText('TenTen Cross 리뷰 남기기');await expect(page.locator('[data-review-list-title]')).toHaveText('TenTen Cross 리뷰');
 await expect(page.locator('[data-review-service-filter]')).toHaveValue('tentencross');
 await page.getByRole('button',{name:'5점',exact:true}).click();await page.locator('[data-review-body]').fill('격리된 E2E 리뷰 예시');await page.locator('[data-review-submit]').click();
 await expect(page.locator('[data-review-message]')).toHaveText('리뷰가 등록되었습니다. 검토 후 공개됩니다.');await expect(page.locator('[data-review-body]')).toHaveValue('');
 expect(calls.find(x=>x.rpc==='list_reviews').body.p_service_key).toBe('tentencross');
 const request=calls.find(x=>x.rpc==='submit_review').body;expect(request).toMatchObject({p_service_key:'tentencross',p_rating:5,p_body:'격리된 E2E 리뷰 예시'});expect(request.p_voter_id).toBeTruthy();console.log('review payload',JSON.stringify(request));
});
test('TenTen feedback opens and submits canonical source path and dedicated service',async({page,context})=>{
 const calls=await fixture(context);await home(page);await page.locator('[data-feedback-open]').click();const modal=page.locator('.ps-feedback-modal');await expect(modal).toBeVisible();
 await modal.locator('textarea').fill('격리된 E2E 기능 개선 요청');await modal.locator('button[type=submit]').click();await expect(modal.locator('.ps-feedback-status')).toHaveText('등록되었습니다. 관리자 승인 후 공개됩니다.');
 expect(calls.find(x=>x.rpc==='list_feedback').body.p_service_key).toBe('tentencross');const request=calls.find(x=>x.rpc==='submit_feedback').body;expect(request).toMatchObject({p_service_key:'tentencross',p_source_path:'/tentencross/',p_body:'격리된 E2E 기능 개선 요청'});expect(request.p_author_id).toBeTruthy();console.log('feedback payload',JSON.stringify(request));
});
test('browsing all or another service preserves TenTen submission provenance',async({page,context})=>{
 const calls=await fixture(context);await page.goto('/reviews/?service=tentencross&source=tentencross');await page.locator('[data-review-service-filter]').selectOption('all');await expect(page).toHaveURL(/service=all&source=tentencross/);
 await expect(page.locator('[data-review-composer-title]')).toHaveText('TenTen Cross 리뷰 남기기');await expect(page.locator('[data-review-list-title]')).toHaveText('전체 서비스 리뷰');await page.locator('[data-review-service-filter]').selectOption('spell-drill');await expect(page).toHaveURL(/service=spell-drill&source=tentencross/);await expect(page.locator('[data-review-list-title]')).toHaveText('Spell Drill 리뷰');
 await page.getByRole('button',{name:'4점',exact:true}).click();await page.locator('[data-review-body]').fill('필터 변경 후 TenTen 리뷰');await page.locator('[data-review-submit]').click();await expect(page.locator('[data-review-message]')).toContainText('등록되었습니다');expect(calls.find(x=>x.rpc==='submit_review').body.p_service_key).toBe('tentencross');
 await page.locator('[data-feedback-open]').click();await page.locator('.ps-feedback-modal textarea').fill('리뷰 페이지에서 개선 요청');await page.locator('.ps-feedback-modal button[type=submit]').click();await expect(page.locator('.ps-feedback-status')).toContainText('등록되었습니다');const request=calls.find(x=>x.rpc==='submit_feedback').body;expect(request).toMatchObject({p_service_key:'tentencross',p_source_path:'/reviews/?service=spell-drill&source=tentencross'});console.log('filtered feedback payload',JSON.stringify(request));
});
