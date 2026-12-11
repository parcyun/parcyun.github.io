"""Refresh attributed release totals after source bank editing; no meaning/difficulty rewriting."""
from pathlib import Path
import json,hashlib,collections
ROOT=Path(__file__).resolve().parents[2];BANK=ROOT/'public/tentencross/lexicon'
load=lambda p:json.loads(Path(p).read_text())
base=load(ROOT/'test/fixtures/tenten-answers-before-20261211.json');old=load(ROOT/'test/fixtures/tenten-answers-before-20261209.json');meta=load(BANK/'provenance-general.json');exp=meta['expansion20261211'];total=0;union=set();newlevels=collections.Counter();summary={}
for name in base:
 rows=load(BANK/(name+'.json'));aa={w['a']for w in rows};before=set(base[name]);added=[w for w in rows if w['a']not in before];total+=len(rows);union|=aa;newlevels.update(w['level']for w in added)
 summary[name]={'baseline':len(before),'total':len(rows),'newUnique':len(added),'removed':sorted(before-aa),'levels':dict(collections.Counter(w['level']for w in rows)),'newLevels':dict(collections.Counter(w['level']for w in added))}
 if name in['general','english']:
  prev=set(old['korean'if name=='general'else'english']);f=meta['files'][name];f.update(total=len(rows),overlap=len(aa&prev),newUnique=len(aa-prev),levels=summary[name]['levels'],lengthHistogram=dict(sorted(collections.Counter(str(len(w['a']))for w in rows).items())),sha256=hashlib.sha256((BANK/(name+'.json')).read_bytes()).hexdigest());f['overlappingAnswers']=[w['a']for w in rows if w['a']in prev]
exp.update(current={'total':total,'uniqueUnion':len(union)},banks=summary,newDifficultyTotals=dict(newlevels));meta['modifiedAt']='2026-12-11';meta['dataVersion']='20261211';(BANK/'provenance-general.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n');(BANK/'expansion-20261211.json').write_text(json.dumps(exp,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'current':exp['current'],'newDifficultyTotals':exp['newDifficultyTotals']},ensure_ascii=False))
