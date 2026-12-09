import { chromium } from 'playwright';
import assert from 'node:assert/strict';
assert.equal(process.env.VERIFY_REVERSIBLE_LIVE_VOTE, '1');
const origin = 'https://parcyun.github.io';
const issue = 'am-so-climate-food';
const api = 'https://geoweb-comments-1093702239224.asia-northeast3.run.app/api/issues/' + issue + '/comments';
const chrome = process.env.E2E_CHROME;
const browser = await chromium.launch(chrome ? { executablePath: chrome, args: ['--use-angle=metal'] } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(15000);
const go = path => page.goto(origin + path, { waitUntil: 'domcontentloaded' });
let id, initial, attempted = false;
async function enter() {
  const story = page.locator('.update-story');
  const tools = page.locator('.geo-world-tools>button');
  await story.or(tools).first().waitFor();
  if (await story.isVisible()) {
    await story.getByRole('button', { name: '시작하기', exact: true }).click();
    await story.waitFor({ state: 'hidden' });
  }
  await tools.click();
  const marker = page.locator('.geo-issue-marker[data-issue="' + issue + '"]');
  await marker.focus();
  await marker.press('Enter');
  await page.locator('.geo-comment-list [data-comment-id]').first().waitFor();
}
function button() {
  return page.locator('[data-comment-id="' + id + '"] .geo-comment-like');
}
async function state(pressed, count) {
  const like = button();
  await like.and(page.locator('[aria-pressed="' + pressed + '"]')).waitFor();
  assert.equal(Number(await like.locator('span').textContent()), count);
}
try {
  await go('/world-map/');
  await enter();
  id = await page.locator('.geo-comment-list [data-comment-id]').first().getAttribute('data-comment-id');
  initial = Number(await button().locator('span').textContent());
  await state(false, initial);
  const response = page.waitForResponse(r => r.url() === api + '/' + id + '/like' && r.request().method() === 'POST');
  attempted = true;
  await button().click();
  const r = await response;
  assert.equal(r.status(), 200);
  const data = await r.json();
  assert.equal(data.likes, initial + 1);
  assert.equal(data.liked, true);
  await state(true, initial + 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enter();
  await state(true, initial + 1);
  await go('/atlas-gears/');
  await go('/world-map/');
  await enter();
  await state(true, initial + 1);
  console.log('comment: live API +1, reload and re-entry passed');
} finally {
  try {
    if (attempted) {
      const token = await page.evaluate(() => localStorage.getItem('ps.geoweb-comment-visitor.v1'));
      if (token) {
        const r = await fetch(api + '/' + id + '/like', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Visitor-Token': token },
          body: JSON.stringify({ active: false }),
          signal: AbortSignal.timeout(8000),
        });
        assert.equal(r.status, 200);
        const restored = await r.json();
        assert.equal(restored.liked, false);
        assert.equal(restored.likes, initial);
        console.log('comment: test vote reversed');
      }
    }
  } finally {
    await browser.close();
  }
}
