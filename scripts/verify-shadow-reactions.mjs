import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

const sql = promisify(execFile);
const base = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:48767';
assert.equal(new URL(base).hostname, '127.0.0.1');
assert.equal(process.env.PGDATABASE, 'studio_shadow', 'Only use the isolated replica');
assert.equal(process.env.PGHOST, '127.0.0.1');
const chrome = process.env.E2E_CHROME;
const browser = await chromium.launch(chrome ? { executablePath: chrome } : {});

const literal = value => {
  assert.match(value, /^[a-zA-Z0-9_-]{1,128}$/);
  return "'" + value + "'";
};
const id = value => {
  assert(Number.isSafeInteger(value) && value > 0);
  return value;
};

try {
  const context = await browser.newContext();
  await context.addInitScript(() => sessionStorage.setItem('ps_admin_pw', 'local-ui-test'));
  await context.route('https://*.supabase.co/rest/v1/rpc/**', async route => {
    const headers = { 'access-control-allow-origin': base, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const fn = new URL(route.request().url()).pathname.split('/').at(-1);
    if (!['list_feedback_with_reaction', 'toggle_feedback_like', 'list_all_reviews', 'toggle_review_like'].includes(fn)) return route.abort();
    const fields = route.request().postDataJSON();
    const voter = literal(fields.p_voter_id);
    const query = {
      list_feedback_with_reaction: () => "select coalesce(json_agg(r),'[]') from public.list_feedback_with_reaction(" + literal(fields.p_service_key) + "," + voter + ") r",
      toggle_feedback_like: () => 'select public.toggle_feedback_like(' + id(fields.p_post_id) + ',' + voter + ')',
      list_all_reviews: () => "select coalesce(json_agg(r),'[]') from public.list_all_reviews(" + voter + ") r",
      toggle_review_like: () => 'select public.toggle_review_like(' + id(fields.p_review_id) + ',' + voter + ')',
    }[fn]();
    try {
      const { stdout } = await sql('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-c', 'set role anon;' + query]);
      await route.fulfill({ status: 200, headers, contentType: 'application/json', body: stdout.trim() });
    } catch (error) {
      console.error(fn + ': ' + (error.stderr?.split('\n')[0] || 'query failed'));
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"shadow query failed"}' });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const go = path => page.goto(base + path, { waitUntil: 'domcontentloaded' });
  for (const kind of ['feedback', 'review']) {
    const feedback = kind === 'feedback';
    const url = feedback ? '/' : '/reviews/?service=all';
    const selector = feedback ? '.ps-feedback-post' : '.review-card';
    const button = feedback ? '.ps-feedback-like' : '.review-like';
    async function open() {
      if (feedback) await page.locator('#foot-report').click();
      await page.locator(selector).first().waitFor();
    }
    await go(url);
    await open();
    const card = page.locator(selector).first();
    const label = await card.locator('p').first().textContent();
    const like = page.locator(selector).filter({ has: page.locator('p', { hasText: label }) }).first().locator(button);
    const count = async () => Number((await like.textContent()).replace(/[^0-9]/g, ''));
    const initial = await count();
    assert.equal(await like.getAttribute('aria-pressed'), 'false');
    const toggle = feedback ? 'toggle_feedback_like' : 'toggle_review_like';
    async function click() {
      const response = page.waitForResponse(res => res.url().endsWith('/' + toggle));
      await like.click();
      const res = await response;
      assert(res.ok());
      return res.json();
    }
    async function expectState(pressed, expected) {
      await like.and(page.locator('[aria-pressed="' + pressed + '"]')).waitFor();
      assert.equal(await count(), expected);
    }
    const on = await click();
    assert.equal(on.liked, true);
    assert.equal(Number(on.like_count), initial + 1);
    await expectState(true, initial + 1);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await open();
    await expectState(true, initial + 1);
    await go('/works/');
    await go(url);
    await open();
    await expectState(true, initial + 1);
    const off = await click();
    assert.equal(off.liked, false);
    assert.equal(Number(off.like_count), initial);
    await expectState(false, initial);
    console.log(kind + ': real shadow count +1, reload, re-entry, rollback passed');
  }
} finally {
  await browser.close();
}
