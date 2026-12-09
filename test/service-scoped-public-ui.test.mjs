import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('shared footer passes its service to the review route and feedback widget', async () => {
  const footer = await read('public/ps-footer.js');

  assert.match(footer, /PSServiceContext\.resolveSubmissionServiceKey/);
  assert.match(footer, /PSServiceContext\.resolveViewServiceKey/);
  assert.match(footer, /service=\$\{encodeURIComponent[^]*source=\$\{encodeURIComponent/);
  assert.match(footer, /__psFeedbackServiceKey/);
  assert.match(footer, /__psFeedbackSubmissionServiceKey/);
  assert.match(footer, /feedback-board\.js[^]*ASSET_VERSION/);
});

test('feedback requests stay scoped to the current service', async () => {
  const feedback = await read('public/feedback-board.js');
  const footer = await read('public/ps-footer.js');

  assert.match(feedback, /list_feedback_with_reaction', \{ p_service_key: serviceKey, p_voter_id: voterId\(\)/);
  assert.match(feedback, /renderLike\(post\.liked === true, post\.like_count\)/);
  assert.match(feedback, /submit_feedback[^]*p_service_key/);
  assert.match(footer, /__psPendingFeedbackOpen/);
  assert.match(feedback, /__psFeedbackOpenReady/);
  assert.match(feedback, /__psPendingFeedbackOpen/);
  assert.match(feedback, /'atlas-gears': 'ATLAS GEARS'/);
  assert.match(feedback, /에 공개된 개선 아이디어가 아직 없습니다/);
});

test('reviews submit, load, like, and sort within the requested service', async () => {
  const reviews = await read('public/reviews.js');

  assert.match(reviews, /ps_review_voter/);
  assert.match(reviews, /submit_review[^]*p_service_key/);
  assert.match(reviews, /submit_review[^]*p_voter_id/);
  assert.match(reviews, /list_reviews[^]*p_service_key[^]*p_voter_id/);
  assert.match(reviews, /toggle_review_like/);
  assert.match(reviews, /p_voter_id/);
  assert.match(reviews, /like_count/);
  assert.match(reviews, /sort\(function/);
  assert.match(reviews, /'atlas-gears': 'ATLAS GEARS'/);
  assert.match(reviews, /에 공개된 리뷰가 아직 없습니다/);
});

test('reviews list provides a hidden-scrollbar ten-card viewport and removes the fade at its end', async () => {
  const page = await read('src/pages/reviews.astro');
  const reviews = await read('public/reviews.js');

  assert.match(page, /scrollbar-width:none/);
  assert.match(page, /\.review-list::-webkit-scrollbar\{display:none\}/);
  assert.match(page, /\.review-list-wrap\.has-overflow:not\(\.is-at-end\)::after/);
  assert.match(reviews, /PSReviewViewport\.maxHeight/);
  assert.match(reviews, /PSReviewViewport\.fadeState/);
  assert.match(reviews, /--review-list-max-height/);
  assert.match(reviews, /is-at-end/);
});

test('public footer and reviews bust caches for the dedicated TenTen service', async () => {
  const [component, spell, reviewsPage, preview, footer] = await Promise.all([
    read('src/components/PsFooter.astro'),
    read('public/spell-drill/index.html'),
    read('src/pages/reviews.astro'),
    read('public/footer-preview.html'),
    read('public/ps-footer.js'),
  ]);
  const expected = '20261030-motion-1';
  assert.match(component, /service-context\.js\?v=20261208-tenten-scope-1/);
  assert.match(component, /ps-footer\.js\?v=20261209-reactions-1/);
  for (const source of [spell, preview]) {
    assert.match(source, new RegExp(`service-context\\.js\\?v=${expected}`));
    assert.match(source, source === spell ? /ps-footer\.js\?v=20261209-reactions-1/ : /ps-footer\.js\?v=20261116-footer-3/);
  }
  assert.match(reviewsPage, new RegExp(`review-viewport\\.js\\?v=${expected}`));
  assert.match(reviewsPage, /reviews\.js\?v=20261208-tenten-scope-1/);
  assert.match(footer, /ASSET_VERSION = '20261209-reactions-1'/);
});
