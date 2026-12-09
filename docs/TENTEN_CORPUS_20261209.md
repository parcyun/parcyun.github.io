# Vocabulary expansion · 2026-12-09

Six categories each add at least1,000 new distinct answers against the frozen baseline in `test/fixtures/tenten-answers-before-20261209.json`:

| Category | Final unique | Newly added |
|---|---:|---:|
| 우리말 | 1,349 | 1,305 |
| 영어 | 1,300 | 1,236 |
| 국어 | 1,123 | 1,082 |
| 수학 | 1,380 | 1,342 |
| 과학 | 1,204 | 1,171 |
| 사회 | 1,163 | 1,137 |

Categories can share the same spelling with different meanings. The cross-category union is6,744 answers; sums of category counts are not a global unique count. Each answer appears once within each category and in one editorial difficulty tier. No copied common list is injected into every tier.

## Source and review scope

The attributed source arrays in `public/tentencross/lexicon/` are the authoritative editable records. They contain dictionary URLs, selected definitions/senses, school bands, editorial difficulty and explicit semesters. The published guide links to `attributions.json`, individual record files and provenance. Original MOE HWP, Kordoc full-page extractions, official dictionary download/API detail responses and EBS HTML snapshots are preserved locally in Downloads/Codex/Artifacts/tenten-corpus-20261209 and the checkout's artifacts/lexicon-* archives; large raw dictionaries are not shipped.

Curricular links cite actual codes in the 2022 revised subject annexes. Full HWP extractions were checked, rather than relying on a truncated preview. Dictionary original-definition matching and focused homonym review caught unrelated senses such as numerator/molecule, language translation/protein translation and intestine/leader. This is not a claim of Ministry approval or a teacher-panel manual review of every difficulty assignment.

Math includes419 directly attested glossary terms and961 explicitly labeled everyday/problem-solving support terms authorized by the user. Science includes concepts and observation examples; examples are not mandatory terminology. Social/science easy tiers retain actual Grade3–6 bands; no Grade1–2 standards were invented. English early difficulty is introductory vocabulary, not a claim that formal English starts in Grade1.

National standards do not fix nationwide semesters. Exact EBS2022 revised unit/lecture keywords from the verified reference courses justify single-semester subsets: Korean37, social102, math44, science36. Shared or unattested words stay in both semesters. Korean/social reference Grade3; math/science reference Grade3/6. Publisher/grade variation and this coverage limit are explicit in the guide and provenance.

Korean dictionary extracts and their adaptations use CC BY-SA2.0KR with attribution. WordNet3.0 notice/disclaimer appears in source English data, generated runtime and attribution manifest. These data terms do not relicense the app interface, code or artwork.

## Compile and verify

After editing the reviewed source arrays, run:

```sh
node scripts/tenten-build-corpus.mjs
node --test test/tenten-corpus-audit.test.mjs test/tenten-corpus-classification.test.mjs test/tenten-round-selection.test.mjs test/tenten-puzzle.test.mjs
```

The compiler rejects invalid2–5-character answers, duplicates, answer-revealing clues, unknown levels/bands/semesters, missing source evidence, invalid curriculum codes and fewer than1,000 genuinely new answers per category. It writes identical slim runtime data plus summary/attributions to public and server trees. Full curriculum/source proof stays outside room state. The browser game imports only grid-position helpers, so players do not download the full vocabulary bank merely to play.

Bulk reconstruction requires the retained local dictionary/source archives. For STEM run `scripts/lexicon/build-stem.py` **then** `scripts/lexicon/finalize-stem.py`, before the compiler. Do not ship the intermediate output: the finalizer preserves narrowed standards, reviewed level splits and source-backed semesters. Reviewed candidate manifests and meaning overrides live beside those scripts. General data has final source-specific corrections in its authoritative JSON; review those before replacing it with any archived generator output.

## Rotation and compatibility

Room checkpoints keep the last120 rounds privately. Selection prefers unseen answers, then avoids the last4 rounds where enough candidates remain, then uses the least-used/least-recent fallback for exhausted narrow pools. Public room responses omit this history and source proof. Legacy checkpoints seed history from their current board and keep existing answers until the next round.

The generator uses144 candidates for broad pools and at most256 for smaller or sparse pools, preserving longer anchors and short words that join their syllables. It alternates longest-first, connectivity-first and random placement orders, so one isolated long word cannot fix every starting seed. If an unused pool cannot make a sufficiently filled board, a bounded retry may reuse older connecting words while excluding the immediately previous board where possible. Existing geometry, crossing validity and5/10/16/22 target board sizes remain. The compact5×5 branch search now requires the same branch-quality threshold as10×10 before early exit.

Runtime capacity remains single-instance1vCPU/512MiB, concurrency1000, timeout120seconds and both service/revision max1. No new backend or database is introduced. Deployment and live verification evidence are recorded in the existing PROGRESS.md and private artifact directory.

## Follow-up from live board-size verification

The first live corpus check found sparse20×20 Korean/social boards despite correct source counts. A longest-word-only seed and two-letter-heavy school classifications combined to expose this. The follow-up corrects73 existing elementary classifications against actual4/6-grade-band standards and adds86 dictionary-attested core/example words, including23 Korean and63 social terms. It does not manufacture words or move middle-school grammar down merely to meet a quota. Initial128 + subsequent24 room boards passed the17-word floor for20×20; some narrow later rounds reuse older bridges. One observed generated round took2.2seconds, so neither constant subsecond generation nor all-unseen rounds is promised.
