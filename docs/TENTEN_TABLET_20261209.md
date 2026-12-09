# Android Chrome letter focus · 2026-12-09

Committed input is processed even when the keyboard omits compositionend. A frame-bound focus retry handles IME focus restoration without overriding another selected cell, a newly started composition or a new word. Standalone Korean jamo stay in the current field until a syllable is committed. Late duplicate events from a previous cell cannot clear the next cell's composition or pull focus backwards. Explicit saves read the active composition, including a deleted character.

Verification: two original event-sequence reproductions failed before the fix; regressions cover stale composition state, focus restoration, standalone jamo, late events, current drafts and a joined Android-tablet context with a resized viewport. Existing paste/backspace, Enter/Shift+Enter, partial saves and Cross Check behavior also passed. Test command: Playwright with test/tenten-e2e/tablet-ime.config.cjs. These are Chrome touch/Android-UA emulation and synthetic IME events, not a physical Samsung keyboard test.

Frontend-only release; the existing room API, Cloud Run capacity, word catalog, account/profile session and public rankings are unchanged. The large corpus expansion continues separately. Cache version: 20261209-tablet-ime.

## Expanded cursor audit

The follow-up audit covers Chrome desktop, Android-tablet Chrome configuration and installed WebKit with an iPhone viewport. Native typing/paste/navigation runs in actual browser engines; IME sequences are synthetic. Physical Samsung/iOS keyboard behavior and native candidate-popup placement are not claimed verified.

Continuous Korean IME input can keep a whole word in one native composition session. Moving native focus midway would cut off a final consonant. While that session is active, the unchanged native buffer stays in its original field and a cell preview shows the trailing syllable and caret in the correct visible cell. Composition completion distributes the answer and moves actual focus. No timeout guesses when a Korean syllable is finished.

Old-word inputs are replaced, so late composition events cannot edit the new word. Late events from an inactive cell may commit its own text but never reclaim focus. Partial paste containing jamo moves to the unfinished cell. Same-word server updates merge into unmodified positions; active composition/local edits remain protected. A requested hint replaces only server-changed positions. Answer/hint completion is tied to the submitted word, selection intent and edit generation, so a delayed response cannot erase a newer draft, change the selected clue or steal focus from another modal.

The initial matrix reproduced the old-field contamination in all three engine configurations. The expanded20-case matrix passed60 checks after the fix, including cancellation, locking and preserving the final consonant. Separate33-check room integration (11 scenarios across the same three browser configurations) covers peer crossings, local hints, concurrent hints and responses delayed across selection/typing. This supersedes the initial frontend-only hotfix: the new fix is included with the vocabulary release and matching backend static assets. Account/profile storage and scoring behavior remain unchanged.

Hint events identify the one revealed grid cell. If a newer peer snapshot supersedes an older POST response, an unhandled matching completion uses the current room state; it never reapplies that stale snapshot. A hint only forces its disclosed cell when its value still matches the latest state.
