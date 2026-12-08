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
