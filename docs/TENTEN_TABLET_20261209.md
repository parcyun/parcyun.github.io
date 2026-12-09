# Android Chrome letter focus · 2026-12-09

Committed input is processed even when the keyboard omits compositionend. A frame-bound focus retry handles IME focus restoration without overriding another selected cell, a newly started composition or a new word. Standalone Korean jamo stay in the current field until a syllable is committed. Late duplicate events from a previous cell cannot clear the next cell's composition or pull focus backwards. Explicit saves read the active composition, including a deleted character.

Verification: two original event-sequence reproductions failed before the fix; regressions cover stale composition state, focus restoration, standalone jamo, late events, current drafts and a joined Android-tablet context with a resized viewport. Existing paste/backspace, Enter/Shift+Enter, partial saves and Cross Check behavior also passed. Test command: Playwright with test/tenten-e2e/tablet-ime.config.cjs. These are Chrome touch/Android-UA emulation and synthetic IME events, not a physical Samsung keyboard test.

Frontend-only release; the existing room API, Cloud Run capacity, word catalog, account/profile session and public rankings are unchanged. The large corpus expansion continues separately. Cache version: 20261209-tablet-ime.
