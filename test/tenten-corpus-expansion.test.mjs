import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { files, validateRecords, compileCorpus } from '../scripts/tenten-build-corpus.mjs';
const read = name => JSON.parse(fs.readFileSync(new URL('../public/tentencross/lexicon/' + name + '.json', import.meta.url)));
const baseline = JSON.parse(fs.readFileSync(new URL('./fixtures/tenten-answers-before-20261211.json', import.meta.url)));
const byFile = Object.fromEntries(Object.values(files).map(name => [name, read(name)]));
const catalog = Object.fromEntries(Object.entries(files).map(([subject, name]) => [subject, byFile[name]]));
const union = lists => new Set(lists.flat());

test('expanded active bank and answer union both exceed three times the frozen release baseline', () => {
  const baselineTotal = Object.values(baseline).reduce((n, rows) => n + rows.length, 0);
  const baselineUnion = union(Object.values(baseline));
  assert.equal(baselineTotal, 7519); assert.equal(baselineUnion.size, 6744);
  const rows = Object.values(byFile).flat();
  assert.ok(rows.length >= baselineTotal * 3, `${rows.length} < ${baselineTotal * 3}`);
  assert.ok(union(rows.map(row => [row.a])).size >= baselineUnion.size * 3);
  for (const [subject, rows] of Object.entries(catalog)) assert.equal(validateRecords(rows, subject), true);
});

test('every original answer remains except the explicitly archived school-use exclusion', () => {
  for (const [name, before] of Object.entries(baseline)) {
    const answers = new Set(byFile[name].map(row => row.a));
    assert.deepEqual(before.filter(answer => !answers.has(answer)), name === 'general' ? ['포르노'] : [], name);
  }
  const archive = read('quarantine-20261211');
  assert.deepEqual(archive.records.map(row => row.a), ['포르노']);
  assert.match(archive.records[0].source.url, /krdict\.korean\.go\.kr/);
});

test('new automatic checks never impersonate a completed human review', () => {
  for (const [name, rows] of Object.entries(byFile)) {
    const before = new Set(baseline[name]);
    for (const row of rows.filter(row => !before.has(row.a))) {
      assert.equal(row.review.meaning, 'dictionary-match-automated', `${name}/${row.a}`);
      assert.equal(row.review.humanReview, 'not-reviewed', `${name}/${row.a}`);
      assert.ok(['editorial', 'editorial-rule'].includes(row.review.difficulty));
      if (row.curriculum) assert.equal(row.review.curriculum, 'source-code-checked');
    }
  }
});

test('advanced additions include academic concepts and genuine high-school science, not only more easy words', () => {
  for (const name of ['general', 'english', 'science']) {
    const before = new Set(baseline[name]);
    const advanced = byFile[name].filter(row => !before.has(row.a) && ['hard', 'challenge'].includes(row.level));
    assert.ok(advanced.length >= (name === 'science' ? 80 : name === 'english' ? 2000 : 450), name);
  }
  const general = new Map(byFile.general.map(row => [row.a, row]));
  for (const word of ['실용주의', '경험주의', '다원론', '구조주의']) assert.equal(general.get(word).level, 'challenge');
  for (const word of ['복학', '면학', '휴학', '재학', '독학', '진학', '개학', '전학']) assert.equal(general.get(word).level, 'med');
  const addedScience = byFile.science.filter(row => !baseline.science.includes(row.a));
  assert.equal(addedScience.length, 88);
  for (const row of addedScience) {
    assert.equal(row.level, 'challenge'); assert.equal(row.gradeBand, '고');
    assert.ok(row.curriculum.standardCodes.every(code => code.startsWith('12')));
    assert.equal(row.curriculum.semesterBasis, 'cross-semester');
    assert.deepEqual(row.semesters, [1, 2]);
  }
});

test('sample-review regressions reject abbreviations, derivative self-clues and inappropriate new meanings', () => {
  const english = new Map(byFile.english.map(row => [row.a, row]));
  for (const word of ['MS', 'LV', 'PES', 'LAT', 'SUPRA', 'THOU', 'LEA', 'JUDAS', 'FREAK', 'COMP', 'DEB', 'SIP', 'LEACH', 'FLAKE', 'GIMP', 'LAZAR', 'MANUS']) assert.ok(!english.has(word), word);
  assert.equal(english.get('ACE').source.synset, 'ace.n.02');
  assert.match(english.get('ACE').q, /playing cards/);
  assert.equal(english.get('MEDIC').source.synset, 'medical_officer.n.01');
  for (const row of byFile.general.filter(row => row.review.ruleVersion === '20261211')) assert.doesNotMatch(row.q, /놀리는 말로|성적인 자극|음란|성행위/);
});

test('new English extension has its own source scope rather than claiming all words belong to MOE basic vocabulary', () => {
  const before = new Set(baseline.english);
  for (const row of byFile.english.filter(row => !before.has(row.a))) {
    assert.match(row.source.curriculumMembership, /not-claimed/);
    assert.ok(row.source.originalDefinition && row.source.synset);
    assert.equal(row.source.entry, row.a.toLowerCase());
  }
  const meta = read('provenance-general');
  for (const name of ['general', 'english']) {
    const bytes = fs.readFileSync(new URL('../public/tentencross/lexicon/' + name + '.json', import.meta.url));
    assert.equal(meta.files[name].sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(meta.dataVersion, '20261211');
});

test('compiled data and attribution versions match, keep full license and exclude quarantined word', () => {
  const { runtime, summary } = compileCorpus(catalog);
  assert.equal(summary.version, '20261211'); assert.ok(summary.allUnique >= 20232);
  assert.ok(!runtime.korean.some(row => row.a === '포르노'));
  const attribution = read('attributions');
  assert.equal(attribution.version, summary.version);
  assert.equal(attribution.expansion.current.total, Object.values(byFile).flat().length);
  assert.equal(attribution.expansion.current.uniqueUnion, summary.allUnique);
  assert.match(attribution.sources.find(source => source.id === 'wordnet-3.0').fullLicenseText, /Copyright 2006 by Princeton University/);
  for (const name of ['word-bank.generated.js', 'lexicon/summary.json', 'lexicon/attributions.json']) {
    assert.equal(fs.readFileSync(new URL('../public/tentencross/' + name, import.meta.url), 'utf8'), fs.readFileSync(new URL('../server/tenten-cross/' + name, import.meta.url), 'utf8'), name);
  }
});
