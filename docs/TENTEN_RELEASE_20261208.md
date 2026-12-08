# TenTen Cross · 2026-12-08

Public entry: https://parcyun.github.io/tenten-cross/
Runtime: https://tenten-cross-1093702239224.asia-northeast3.run.app/
Guide: https://parcyun.github.io/dexterity/guidebook/tenten-cross/

Pages redirects to the same-origin Cloud Run app, room API and SSE. Dedicated service/account and private Firestore checkpoints; single authoritative instance restores rooms after revision replacement. Two-hour rooms. Browser profiles/local rankings belong to the Cloud Run origin, separate from Pages. Real Google OAuth sign-in remains unverified.

Validation: Playwright9 critical flows (both modes, full rounds, hints/wrong answers, next round, retry/result/ranking, two-browser co-op, subject sheet, first-visit intro, four widths);25 puzzle/room/Spell scoring tests;5 guidebook checks; Astro build. Final mobile4-width regression and live intro/screenshots/guide navigation smoke. Firestore recovery across revisions tested with disposable rooms.

E2E: test/tenten-e2e/npm install then npm test against local room server. TENTEN_TEST_URL overrides origin. Screenshots: public/images/guides/tenten. Runtime deployment instructions: server/tenten-cross/README.md. Runtime files/test credentials/unrelated user work excluded.

Official dictionary meanings verified for35 entries; grade/semester classifications and remaining examples remain editorial samples. Music credits: server/tenten-cross/audio/CREDITS.md.
