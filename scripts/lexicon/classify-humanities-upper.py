#!/usr/bin/env python3
"""Apply explicit, source-grounded upper-elementary classifications; no invented words."""
import collections,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ART=Path.home()/'Downloads/Codex/Artifacts/tenten-corpus-20261209/curriculum-humanities'
SPEC=ROOT/'scripts/lexicon/humanities-upper-elementary.json'
ADDITIONS=ROOT/'scripts/lexicon/humanities-upper-additions.json'
def classify(records,subject,standards):
 byword={r['a']:r for r in records};changes=[]
 for group in json.loads(SPEC.read_text())[subject]:
  code=group['code'];assert code in standards,code
  for answer in group['words'].split():
   if answer not in byword:continue
   record=byword[answer]
   assert 3<=len(answer)<=5,answer
   if record['level']=='easy':raise ValueError(('Do not promote lower-grade anchors',subject,answer))
   before={'level':record['level'],'gradeBand':record['gradeBand'],'codes':record['curriculum']['standardCodes']}
   record['level']='med';record['gradeBand']='초3-6'
   record['curriculum'].update(standardCodes=[code],evidenceText=standards[code],classificationBasis='2022-upper-elementary-review',linkReason=group['reason'])
   changes.append({'a':answer,'before':before,'afterCode':code,'reason':group['reason']})
 return changes

def add_core(records,subject):
 existing={r['a'] for r in records};added=[]
 for record in json.loads(ADDITIONS.read_text())[subject]:
  if record['a'] not in existing:records.append(record);existing.add(record['a']);added.append(record['a'])
 return added

def run():
 summary={};changes={};provenance_path=ROOT/'public/tentencross/lexicon/curriculum-humanities/provenance-humanities.json';provenance=json.loads(provenance_path.read_text())
 for subject,name,source in [('국어','korean-subject','korean'),('사회','social','social')]:
  path=ROOT/'public/tentencross/lexicon'/(name+'.json');records=json.loads(path.read_text());standards=json.loads((ART/(source+'-full-standards.json')).read_text())
  new_answers=add_core(records,subject);changes[subject]=classify(records,subject,standards)
  prior={c['a']:c for c in provenance.get('upperElementaryReview',{}).get('changes',{}).get(subject,[])}
  for change in changes[subject]:
   if change['a'] in prior:change['before']=prior[change['a']]['before']
  path.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
  summary[subject]={'changed':len(changes[subject]),'addedThisRun':len(new_answers),'total':len(records),'promoted':sum(x['before']['level']!='med' for x in changes[subject]),'medLengths':dict(collections.Counter(str(len(r['a'])) for r in records if r['level']=='med'))}
  info=provenance['subjects'][name];info['count']=len(records);info['unique']=len({r['a'] for r in records});info['alignment']=dict(collections.Counter(r['curriculum']['alignment'] for r in records));info['difficulty']=dict(collections.Counter(r['level'] for r in records));info['gradeBand']=dict(collections.Counter(r['gradeBand'] for r in records));info['semester']=dict(collections.Counter(','.join(map(str,r['semesters'])) for r in records))
  provenance['usedStandards'][subject]={}
  for r in records:
   for code in r['curriculum']['standardCodes']:provenance['usedStandards'][subject][code]=standards[code]
 provenance['upperElementaryReview']={'addedRecords':{sub:[{'a':r['a'],'level':r['level'],'code':r['curriculum']['standardCodes'][0],'source':r['source']['url']} for r in json.loads(ADDITIONS.read_text())[sub]] for sub in ['국어','사회']},'date':'2026-12-09','reason':'Correct concept-specific school classification that was previously inferred too strongly from general word frequency; no lower-grade filler promoted.','source':'Official 2022 Korean/Social full curriculum, parsed with Kordoc','changes':changes,'schoolDifficulty':'Editorial recommendation within the cited upper-elementary instructional context; not a Ministry-mandated word list.'}
 if not any('표준국어대사전' in source.get('title','') for source in provenance['sources']):provenance['sources'].append({'title':'국립국어원 표준국어대사전','url':'https://kdict.korean.go.kr/','license':'CC BY-SA 2.0 KR','licenseUrl':'https://kdict.korean.go.kr/info/copyright','sourceSnapshots':'upper-core-stdict.json; elementary-core-dictionary-evidence.json','changes':'실제 등재된 전문어·단어에서 교육과정 핵심어를 골랐으며 ^ 및 - 표기의 철자 근거를 기록함. 일부 원뜻은 핵심 첫 문장만 발췌하거나 쉬운 표현으로 다듬었고 source.originalDefinition에 원뜻을 보존함.'})
 provenance_path.write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n');(ART/'upper-elementary-review.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False,indent=2))
if __name__=='__main__':run()
