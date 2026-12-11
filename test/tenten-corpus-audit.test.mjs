import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { files, validateRecords, compileCorpus } from '../scripts/tenten-build-corpus.mjs';

const read = name => JSON.parse(fs.readFileSync(new URL('../public/tentencross/lexicon/' + name + '.json', import.meta.url)));
const baseline = JSON.parse(fs.readFileSync(new URL('./fixtures/tenten-answers-before-20261209.json', import.meta.url)));
const catalog = Object.fromEntries(Object.entries(files).map(([subject, name]) => [subject, read(name)]));
const sample = {
  id: 'audit-cat', a: 'CAT', q: 'A small domesticated feline.', level: 'easy', gradeBand: '초1-2',
  semesters: [1, 2], subject: 'english', source: { title: 'Audit fixture', url: 'https://example.com', license: 'CC0' },
  review: { meaning: 'source-checked', difficulty: 'editorial' },
};

test('all six banks add at least 1,000 genuinely new unique answers over the frozen baseline', () => {
  assert.deepEqual(Object.keys(catalog).sort(), ['korean', 'english', '국어', '수학', '과학', '사회'].sort());
  for (const [subject, rows] of Object.entries(catalog)) {
    assert.equal(validateRecords(rows, subject), true);
    const before = new Set(baseline[subject]);
    const added = new Set(rows.map(row => row.a).filter(answer => !before.has(answer)));
    assert.ok(added.size >= 1000, `${subject}: ${added.size} added answers`);
  }
});

test('compiler rejects fabricated grade bands and duplicate or noncanonical semester lists', () => {
  assert.throws(() => validateRecords([{ ...sample, gradeBand: 'grade-made-up' }], 'english'), /classification|grade/i);
  for (const semesters of [[1, 1], [2, 2], [2, 1], [2, 1, 1]]) {
    assert.throws(() => validateRecords([{ ...sample, semesters }], 'english'), /semester/i);
  }
});

test('English answer leakage respects case and word boundaries', () => {
  for (const q of ['A CAT is a feline.', 'A cat is an animal.', 'Known as “cat”.']) {
    assert.throws(() => validateRecords([{ ...sample, q }], 'english'), /disclosed/);
  }
  assert.equal(validateRecords([{ ...sample, q: 'A catalogue companion, described as a feline.' }], 'english'), true);
});

test('current grade and semester metadata are explicit and internally consistent', () => {
  for (const [subject, rows] of Object.entries(catalog)) {
    for (const row of rows) {
      assert.ok(['초1-2', '초3-6', '중', '고'].includes(row.gradeBand), `${subject}/${row.a}`);
      assert.ok(['1', '2', '1,2'].includes(row.semesters.join(',')), `${subject}/${row.a}`);
      if (!row.curriculum) continue;
      assert.ok(['reviewed', 'source-code-checked'].includes(row.review.curriculum), `${subject}/${row.a}`);
      if (row.review.curriculum === 'source-code-checked') assert.equal(row.review.humanReview, 'not-reviewed', `${subject}/${row.a}`);
      if (row.curriculum.semesterBasis === 'textbook-unit') {
        const evidence = Array.isArray(row.curriculum.semesterEvidence) ? row.curriculum.semesterEvidence : [row.curriculum.semesterEvidence];
        assert.ok(evidence.length && evidence.every(item => item?.url?.startsWith('https://')), `${subject}/${row.a}: missing semester source`);
        if (evidence.every(item => Number.isInteger(item.semester))) {
          assert.deepEqual([...new Set(evidence.map(item => item.semester))].sort(), row.semesters, `${subject}/${row.a}: semester source mismatch`);
        }
      } else {
        assert.equal(row.curriculum.semesterBasis, 'cross-semester', `${subject}/${row.a}`);
        assert.deepEqual(row.semesters, [1, 2], `${subject}/${row.a}: semester-specific claim without textbook evidence`);
      }
      if (subject === '사회' || subject === '과학') assert.notEqual(row.gradeBand, '초1-2', `${subject}/${row.a}: no invented Grade1–2 subject standard`);
    }
  }
});

test('compiler preserves bank-specific clues when homographs are shared across subjects', () => {
  const { runtime } = compileCorpus(catalog);
  const get = (subject, answer) => runtime[subject].find(row => row.a === answer)?.q;
  assert.match(get('국어', '고려'), /생각/);
  assert.match(get('사회', '고려'), /왕건/);
  assert.notEqual(get('수학', '분자'), get('과학', '분자'));
  assert.match(get('수학', '분자'), /분수|가로줄/);
  assert.match(get('과학', '분자'), /물질|원자/);
});

test('humanities homographs retain the meaning used by their actual curricular context', () => {
  const rows = Object.fromEntries(['국어', '사회'].map(subject => [subject, new Map(catalog[subject].map(row => [row.a, row]))]));
  for (const [subject, word, pattern] of [
    ['국어', '줄거리', /글의 내용|이야기/], ['국어', '동시', /어린이/], ['국어', '문장', /기본 단위/],
    ['국어', '받침', /한글/], ['국어', '사랑', /소중히/], ['국어', '배경', /문학 작품/],
    ['사회', '가구', /한 집/], ['사회', '한식', /명절/], ['사회', '전선', /기단/],
    ['사회', '기관', /조직/], ['사회', '부채', /돈/], ['사회', '성벽', /성의 벽/], ['사회', '요강', /그릇/],
  ]) assert.match(rows[subject].get(word).q, pattern, `${subject}/${word}`);
});

test('science homographs describe the scientific concept rather than an unrelated dictionary sense', () => {
  const rows = new Map(catalog.과학.map(row => [row.a, row]));
  if (rows.has('수초')) {
    const entry = rows.get('수초');
    const neural = entry.curriculum.standardCodes.some(code => code.startsWith('12생과02'));
    assert.match(entry.q, neural ? /신경|축삭|지질/ : /물속|물가|식물/, '수초 clue and curricular context');
  }
  for (const [word, required] of [
    ['대장', /소장|항문|창자/], ['전위', /전하|전기|에너지/],
    ['양자', /불연속|단위|에너지/], ['전사', /RNA|리보핵산|유전 정보/i], ['번역', /단백질|아미노산|리보솜/],
    ['계수', /반응식|화학식|분자|몰수/], ['평형', /힘|합력|알짜힘/],
    ['열효율', /열기관|일.*열|열.*일/], ['유기물', /탄소/], ['무기물', /유기|탄소|광물/],
  ]) {
    // Removing an ambiguous term is a valid fix; the minimum corpus-size test
    // separately prevents a reduction below the requested 1,000 new answers.
    if (!rows.has(word)) continue;
    assert.match(rows.get(word).q, required, `${word}: ${rows.get(word).q}`);
  }
});

const standardsIndex = JSON.parse(fs.readFileSync(new URL('../public/tentencross/lexicon/curriculum-standards-index.json', import.meta.url)));
test('all subject standards exist in the official full-source code index', () => {
  for (const subject of ['국어', '수학', '과학', '사회']) {
    const codes = new Set(standardsIndex[subject].standardCodes);
    assert.ok(codes.size > 100, `${subject}: incomplete official code index`);
    assert.equal(validateRecords(catalog[subject], subject, { standardCodes: codes }), true);
    const first = catalog[subject][0];
    assert.throws(() => validateRecords([{ ...first, curriculum: { ...first.curriculum, standardCodes: ['2022-fabricated-code'] } }], subject, { standardCodes: codes }), /unrecognized/);
  }
});
