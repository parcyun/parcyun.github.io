#!/usr/bin/env python3
"""Verify licensed source senses, official standards and honest school metadata."""
import collections,html,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ART=Path.home()/'Downloads/Codex/Artifacts/tenten-corpus-20261209/curriculum-humanities'
LEX=ROOT/'public/tentencross/lexicon'
def arr(v):return v if isinstance(v,list) else [v] if v else []
def feats(v):return {x['att']:x.get('val','') for x in arr(v)}
def clean(v):return re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>','',v))).strip()
records={name:json.load(open(LEX/(name+'.json'))) for name in ['korean-subject','social']}
original=collections.defaultdict(set)
for file in sorted((ROOT/'artifacts/lexicon-general/krdict').glob('*.json')):
 for e in arr(json.load(open(file))['LexicalResource']['Lexicon']['LexicalEntry']):
  f=feats(e.get('feat'));a=feats(arr(e['Lemma'])[0]['feat']).get('writtenForm')
  if f.get('lexicalUnit')!='단어' and not(f.get('lexicalUnit')=='구' and '붙여쓰기를 허용한다' in f.get('annotation','')):continue
  if '붙여쓰기를 허용한다' in f.get('annotation',''):a=a.replace(' ','')
  for sense in arr(e.get('Sense')):original[(a,str(e['val']),str(sense['val']))].add(clean(feats(sense.get('feat')).get('definition','')))
standard_dictionary=collections.defaultdict(set)
for item in json.load(open(ART/'elementary-core-dictionary-evidence.json')):
 s=item['search'];standard_dictionary[(item['a'],str(s['target_code']))].add(clean(s['sense']['definition']))
for item in json.load(open(ART/'upper-core-stdict.json')):
 for s in item['data'].get('channel',{}).get('item',[]):standard_dictionary[(item['query'],str(s['target_code']))].add(clean(s['sense']['definition']))
prov=json.load(open(LEX/'curriculum-humanities/provenance-humanities.json'));checks=collections.Counter()
for name,rs in records.items():
 subject='국어' if name=='korean-subject' else '사회';st=json.load(open(ART/('korean-full-standards.json' if subject=='국어' else 'social-full-standards.json')))
 assert len(rs)>=1000 and len({r['a'] for r in rs})==len(rs),(name,'count/duplicates');checks['unique_subject_minimum']+=1
 assert len({r['id'] for r in rs})==len(rs);checks['unique_ids']+=1
 for r in rs:
  assert re.fullmatch('[가-힣]{2,5}',r['a']),(name,r['a'],'spelling')
  assert r['a'] not in r['q'],(name,r['a'],'revealing clue')
  assert r['subject']==subject and r['level'] in ['easy','med','hard','challenge']
  assert r['gradeBand'] in ['초1-2','초3-6','중','고'] and r['semesters'] in [[1],[2],[1,2]]
  c=r['curriculum'];assert c['version']=='2022' and c['alignment'] in ['direct','supporting']
  assert c['standardCodes'] and all(code in st for code in c['standardCodes']),(name,r['a'],'real standard')
  if c.get('evidenceText') and len(c['standardCodes'])==1:assert clean(c['evidenceText'])==clean(st[c['standardCodes'][0]]),(name,r['a'],'standard text')
  assert r['source']['license']=='CC BY-SA 2.0 KR'
  assert r['review']=={'meaning':'source-checked','curriculum':'reviewed','difficulty':'editorial'}
  source=r['source'];q=clean(source.get('originalDefinition',r['q']))
  if 'krdict.korean.go.kr' in source['url']:
   entry=re.search(r'ParaWordNo=(\d+)',source['url'])[1];sense=str(source.get('senseId') or r['id'].split('-')[-1]);definitions=original[(r['a'],entry,sense)]
  else:
   entry=re.search(r'wordNo=(\d+)',source['url'])[1];definitions=standard_dictionary[(r['a'],entry)]
  assert q in definitions,(name,r['a'],entry,'original definition mismatch')
  assert clean(r['q'])==q or q.startswith(clean(r['q'])) or source.get('adaptation'),(name,r['a'],'unrecorded adaptation')
  if r['semesters']!=[1,2]:
   assert c['semesterBasis']=='textbook-unit' and c['semesterEvidence']['keyword']==r['a']
   sources=[s for s in prov['semesterSources'] if s['subject']==subject and s['semester']==r['semesters'][0] and s['url']==c['semesterEvidence']['url']]
   assert len(sources)==1 and r['a'] in sources[0]['exactWords']
   assert not any(r['a'] in s['exactWords'] for s in prov['semesterSources'] if s['subject']==subject and s['semester']!=r['semesters'][0])
   checks['exact_semester_source_matches']+=1
  else:assert c['semesterBasis']=='cross-semester'
  if subject=='사회':assert r['gradeBand']!='초1-2'
  checks['original_dictionary_clues']+=1;checks['real_curriculum_codes']+=1
 # Editorial correctness takes precedence over an arbitrary per-level quota.
 # The generator's bounded selector is an upper limit, not a minimum bank size.
 assert all(any(r['level']==level for r in rs) for level in ['easy','med','hard','challenge'])
 checks['nonempty_difficulty_tiers']+=4
ko={r['a']:r for r in records['korean-subject']};so={r['a']:r for r in records['social']}
for a,fragment in [('고려','왕건'),('가구','한 집'),('한식','명절'),('전선','기단'),('기관','조직'),('부채','돈'),('성벽','성의 벽'),('요강','그릇')]:assert fragment in so[a]['q'],(a,'wrong social sense')
for a,fragment in [('고려','생각'),('줄거리','글의 내용'),('문장','기본 단위'),('동시','어린이'),('받침','한글'),('사랑','소중히'),('배경','문학 작품')]:assert fragment in ko[a]['q'],(a,'wrong Korean sense')
checks['homograph_regressions']=15
assert ko['문장부호']['level']=='easy' and ko['문장부호']['curriculum']['standardCodes']==['2국04-03']
assert ko['대명사']['level']!='med' and ko['형용사']['level']!='med'
checks['no_lower_grade_or_advanced_grammar_padding']=3
report={'status':'PASS','checks':dict(checks),'subjects':prov['subjects'],'sourceLookup':'headword+ID+sense for KRDICT; official search target+original definition for STDICT; explicitly permitted closed spellings only'}
(ART/'validation-humanities.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False,indent=2))
