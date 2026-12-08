# TenTen Cross · 2026-12-08

Public entry: https://parcyun.github.io/tentencross/
Runtime: https://tenten-cross-1093702239224.asia-northeast3.run.app/
Guide: https://parcyun.github.io/dexterity/guidebook/tenten-cross/

Frontend stays on Pages /tentencross/. Room API and SSE use the dedicated Cloud Run origin with exact-Origin CORS (https://parcyun.github.io), no cross-origin cookies. Existing root game-account.js, browser-profile.js and Firebase app name/persistence are shared unchanged with Spell Drill/GeoWeb/Satury. Same-origin browser profile name/id/version verified across service navigation. Google OAuth session uses the same origin/app; no new separate account store. Cloud Run remains the single room authority with private Firestore checkpoints and two-hour expiry.

Validation: Playwright9 critical flows (both modes, full rounds, hints/wrong answers, next round, retry/result/ranking, two-browser co-op, subject sheet, first-visit intro, four widths);25 puzzle/room/Spell scoring tests;5 guidebook checks; Astro build. Final mobile4-width regression and live intro/screenshots/guide navigation smoke. Firestore recovery across revisions tested with disposable rooms.

E2E: test/tenten-e2e/npm install then npm test against local room server. TENTEN_TEST_URL overrides origin. Screenshots: public/images/guides/tenten. Runtime deployment instructions: server/tenten-cross/README.md. Runtime files/test credentials/unrelated user work excluded.

Official dictionary meanings verified for35 entries; grade/semester classifications and remaining examples remain editorial samples. Music credits: server/tenten-cross/audio/CREDITS.md.

## Follow-up UI/data update
Home fits320x568–desktop without page scrolling; home BGM honors sound preferences and browser gesture policy. Shared guide uses plain question mark. Words are2–5letters; placements favor internal crossings and branch hubs instead of diagonal chains. My best/recent local records are profile-scoped and share Spell Drill record-feedback layout, award animation and sound. Crossword pattern references: Stanford CS106B NYT Mini example https://web.stanford.edu/class/archive/cs/cs106b/cs106b.1224/lectures/10-recursion-5/Slides.pdf and Columbia constraint model https://www.cs.columbia.edu/~evs/ais/finalprojs/steinthal/ . New word clues/grade assignments remain editorial examples.

## Reviews, feedback and administration · 2026-12-08

Dedicated `tentencross` service labels now connect canonical/legacy game routes, public review filters/composer, feedback submissions and administrator service filters. Existing historical reviews have no stored source path and were not guessed/reclassified. Exact-path feedback misclassification count was zero.

Live Supabase migration `20261208051147_tentencross_feedback_reviews_scope` extends existing service-key allowlists/constraints only. RLS, grants, function security and administrator-password checks are preserved. SQL rollback tests exercise actual submissions, pending privacy, scoped published reads, source-path matching, and invalid administrator-password rejection; all fixtures roll back. No real review or request was published by verification.

`public/admin-ui.css` is scoped to the two administration routes and their six modes. It follows selected Apple HIG principles: grouped light surfaces, consistent navigation, minimum44px controls, press/focus states, form labels, mobile navigation visibility, and16px mobile inputs. References: https://developer.apple.com/design/human-interface-guidelines/buttons and https://developer.apple.com/design/human-interface-guidelines/accessibility . Public pages/iframe preview retain their own designs.

Validation: Astro27page build;68 service/review/feedback unit checks;6 public submission browser checks;18 administrator browser checks (desktop1280/mobile390, mocked RPCs/isolated session, filter/approval payloads and edit-dialog cancellation). Existing real administrator session was absent, so positive operating-account login/moderation UI was not exercised. Authentication itself was not changed. `/admin/` remains the entry point.

## Metadata and QR parity · 2026-12-08
TenTen now uses the same `/favicon.svg` as Spell Drill. Static head includes canonical, description, indexable robots, full OG/Twitter metadata and WebApplication JSON-LD. Branded OG `/images/og/tentencross-20261208.png` is1200×630. Canonical game and guide URLs are registered in the existing sitemap. External Search Console submission/indexing was not performed or verified.

Actual QR comparisons found inherited TenTen button padding hiding reset/pin icons. Shared QR tools now explicitly set30px border-box controls, zero padding and18px nonshrinking icons. TenTen QR uses the existing high-correction Dexter generator and encodes canonical Pages URL. Raster decode at220/480/960 verified. Desktop/mobile E2E4 passed for both games: open, icon sizes, move/resize, reset, pin/Escape, close/focus restore. Metadata/navigation/guide tests11 passed and27page build passed.

## Cooperative rooms, letter entry and public ranking

The urgent `Failed to fetch` incident was traced to platform429responses: long-lived SSE filled the previous80request slots. Runtime revision00010 restored access with concurrency1000/max1, response-close cleanup, ended-room stream closure and55second reconnection. Subsequent release retains these settings.

Rooms now allow50players including the host. Explicit board width/height and equal grid rows preserve square cells for joined players at100–400%zoom. Start/join buttons are66px tall with additional top spacing; narrow home layouts remain within the browser view.

Answer fields now contain one native input per letter. Committed letters move focus forward; IME composition stays in its original cell. Paste, arrows, backspace, Enter and Shift+Enter preserve positional blanks. Super Summit accepts partial answers with at least one letter and allows re-selection/editing without revealing correctness or applying red shake. Whole-board mismatch has a neutral message. Cross Check retains individual wrong-answer feedback and duplicate-score protection.

Public ranking now uses explicit submission of new server-verified completed rounds. Public responses contain nickname and performance metrics only. Existing local history stays in personal best/recent sections; unverified legacy scores cannot be published. The guide describes these behaviors.

Validation:13unit checks for room capacity, partial/edit saves, score protection, private receipts, consent, idempotence, filtering and Firestore storage;13browser checks for host/guest geometry, mobile home fit, Korean IME, partial restore, neutral Super Summit feedback, Cross Check feedback and full completion→receipt→explicit public submission in both modes. Test rankings use an isolated memory store and do not publish production fixtures.

## Super Summit shared grading feedback

Saved board state is now shared as editing/ready/wrong/complete. Editing uses a thin amber pulse; the transition to all cells saved flashes the panel interior once for300ms and shows a fixed3px amber outline. Outline and flash layers are absolute overlays, so crossword geometry is unchanged. Repeated selection, heartbeat and SSE updates do not retrigger readiness. Whole-board mismatch broadcasts a centered red `오답!`/`INCORRECT!` popup for900ms and a red pulsing outline; a new saved answer or hint reevaluates readiness. Individual saves still reveal no correctness and never shake the input. Complete grading reuses the green/jackpot celebration and next round.

Only the authenticated host can grade the whole board. Guests retain a disabled submit button and visible explanation; direct requests are rejected before any mutation. Old room checkpoints without the new state derive a safe view fallback. Reduced-motion preference uses static borders and popup text.

Validation:19backend unit checks,4two-browser feedback/permission/motion checks plus a targeted geometry/capture check,13existing cooperative/letter-entry/public-ranking regressions, and27page Astro build passed. Desktop/mobile captures confirm the centered popup. Shared footer, account/profile, scoring rules and Cloud Run capacity settings remain unchanged.
