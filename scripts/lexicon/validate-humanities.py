#!/usr/bin/env python3
"""Verify every public clue against original dictionary word+ID+sense data."""
import collections,json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ART=Path.home()/'Downloads/Codex/Artifacts/tenten-corpus-20261209/curriculum-humanities'
LEX=ROOT/'public/tentencross/lexicon'
def arr(v):return v if isinstance(v,list) else [v] if v else []
def feats(v):return {x['att']:x.get('val','') for x in arr(v)}
records={name:json.load(open(LEX/(name+'.json'))) for name in ['korean-subject','social']}
needed={(r['a'],r['source']['url'].split('=')[-1],r['id'].split('-')[-1]) for rs in records.values() for r in rs};original={}
for file in sorted((ROOT/'artifacts/lexicon-general/krdict').glob('*.json')):
 for e in arr(json.load(open(file))['LexicalResource']['Lexicon']['LexicalEntry']):
  if feats(e.get('feat')).get('lexicalUnit')!='단어':continue
  a=feats(arr(e['Lemma'])[0]['feat']).get('writtenForm')
  for sense in arr(e.get('Sense')):
   key=(a,str(e['val']),str(sense['val']))
   if key in needed:original.setdefault(key,set()).add(feats(sense.get('feat')).get('definition','').strip())
prov=json.load(open(LEX/'curriculum-humanities/provenance-humanities.json'))
checks=collections.Counter()
for name,rs in records.items():
 subject='국어' if name=='korean-subject' else '사회';st=json.load(open(ART/('korean-standards.json' if subject=='국어' else 'social-standards.json')))
 assert len(rs)>=1000 and len({r['a'] for r in rs})==len(rs),(name,'count/duplicates');checks['unique_subject_minimum']+=1
 assert len({r['id'] for r in rs})==len(rs);checks['unique_ids']+=1
 for r in rs:
  assert re.fullmatch('[가-힣]{2,5}',r['a']),(name,r['a'],'spelling')
  assert r['a'] not in r['q'],(name,r['a'],'revealing clue')
  assert r['subject']==subject and r['level'] in ['easy','med','hard','challenge']
  assert r['gradeBand'] in ['초1-2','초3-6','중','고']
  assert r['semesters'] in [[1],[2],[1,2]]
  assert r['curriculum']['version']=='2022' and r['curriculum']['alignment'] in ['direct','supporting']
  assert r['curriculum']['standardCodes'] and all(c in st for c in r['curriculum']['standardCodes']),(name,r['a'],'real standard')
  assert r['source']['license']=='CC BY-SA 2.0 KR'
  assert r['review']=={'meaning':'source-checked','curriculum':'reviewed','difficulty':'editorial'}
  key=(r['a'],r['source']['url'].split('=')[-1],r['id'].split('-')[-1])
  assert r['q'] in original.get(key,set()),(name,key,'original source does not match')
  if r['semesters']!=[1,2]:
   c=r['curriculum'];assert c['semesterBasis']=='textbook-unit' and c['semesterEvidence']['keyword']==r['a']
   source=[s for s in prov['semesterSources'] if s['subject']==subject and s['semester']==r['semesters'][0] and s['url']==c['semesterEvidence']['url']]
   assert len(source)==1 and r['a'] in source[0]['exactWords']
   assert not any(r['a'] in s['exactWords'] for s in prov['semesterSources'] if s['subject']==subject and s['semester']!=r['semesters'][0])
   checks['exact_semester_source_matches']+=1
  else:assert r['curriculum']['semesterBasis']=='cross-semester'
  if subject=='사회':assert r['gradeBand']!='초1-2'
  checks['original_dictionary_clues']+=1;checks['real_curriculum_codes']+=1
 # Each game difficulty needs enough candidates for the 144-word bounded selector.
 assert all(sum(r['level']==lev for r in rs)>=144 for lev in ['easy','med','hard','challenge']),(name,'insufficient difficulty candidates')
 checks['144_candidates_per_difficulty']+=4
# Regression examples intentionally have different meanings across subjects.
ko={r['a']:r for r in records['korean-subject']};so={r['a']:r for r in records['social']}
for a,fragment in [('고려','왕건'),('가구','한 집'),('한식','명절'),('전선','기단'),('기관','조직'),('부채','돈'),('성벽','성의 벽'),('요강','그릇')]:assert fragment in so[a]['q'],(a,'wrong social sense')
for a,fragment in [('고려','생각'),('줄거리','글의 내용'),('문장','기본 단위'),('동시','어린이'),('받침','한글'),('사랑','소중히'),('배경','문학 작품')]:assert fragment in ko[a]['q'],(a,'wrong Korean sense')
checks['homograph_regressions']=15
report={'status':'PASS','checks':dict(checks),'subjects':prov['subjects'],'sourceLookup':'lexicalUnit=단어 and [headword,id,sense]; idioms reusing IDs excluded'}
(ART/'validation-humanities.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False,indent=2))
