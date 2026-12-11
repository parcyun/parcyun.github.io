"""Read-only audit of exact dictionary linkage and preservation of the release baseline."""
from pathlib import Path
import json,re,html,collections,nltk,hashlib
ROOT=Path(__file__).resolve().parents[2]
ART=Path('/Users/parcyun/Downloads/Codex/Artifacts/tenten-fixes-20261211/corpus-expansion')
BANK=ROOT/'public/tentencross/lexicon'
load=lambda p:json.loads(Path(p).read_text())
def arr(v):return v if isinstance(v,list)else[v]if v else[]
def feats(v):return{x['att']:x.get('val','')for x in arr(v)}
def clean(s):return re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>','',s))).strip()
idx={}
for file in sorted((ROOT/'artifacts/lexicon-general/krdict').glob('*.json')):
 for e in arr(load(file)['LexicalResource']['Lexicon']['LexicalEntry']):
  ef=feats(e.get('feat'))
  if ef.get('lexicalUnit')!='단어':continue
  a=feats(arr(e['Lemma'])[0]['feat']).get('writtenForm','')
  if '붙여쓰기를 허용한다'in ef.get('annotation',''):a=a.replace(' ','')
  for s in arr(e.get('Sense')):idx[(a,str(e['val']),str(s['val']))]=clean(feats(s.get('feat')).get('definition',''))
nltk.data.path.insert(0,str(ROOT/'artifacts/lexicon-general/nltk_data'))
from nltk.corpus import wordnet as wn
result={'version':'20261211','automaticChecks':{},'failures':[],'limitation':'Dictionary identity/definition checks are automated. Difficulty is editorial-rule classified, not a claim of complete human review or official grade allocation.'}
for name in ['general','english']:
 rows=load(BANK/(name+'.json'));before={w['a']:w for w in load(ART/'baseline'/(name+'.json'))};checked=0;preserved=0;legacyAdapted=[]
 for w in rows:
  a=w['a'];src=w['source']
  if a in before:
   if w!=before[a]:result['failures'].append([name,a,'baseline record changed'])
   else:preserved+=1
  else:
   if w['review'].get('humanReview')!='not-reviewed'or w['review']['meaning']!='dictionary-match-automated':result['failures'].append([name,a,'misleading review status'])
  if name=='general':
   key=(a,str(src.get('entryId',src['url'].split('ParaWordNo=')[-1])),str(src.get('senseId','')))
   raw=idx.get(key)
   if not raw or clean(src.get('originalDefinition',w['q']))!=raw:result['failures'].append([name,a,'dictionary headword+entry+sense mismatch',key])
   if a not in before and clean(w['q'])!=raw:result['failures'].append([name,a,'clue differs from selected dictionary sense'])
  else:
   syn=wn.synset(src['synset']);raw=syn.definition()
   if src['entry']not in [l.name()for l in syn.lemmas()]:result['failures'].append([name,a,'exact lemma absent from selected synset'])
   if a not in before:
    if src.get('originalDefinition')!=raw or clean(w['q']).rstrip('.!?').lower()!=clean(raw).rstrip('.!?').lower():result['failures'].append([name,a,'clue differs from selected WordNet definition'])
   elif clean(w['q']).rstrip('.!?').lower()!=clean(raw).rstrip('.!?').lower():legacyAdapted.append(a)
  checked+=1
 removed=sorted(set(before)-{w['a']for w in rows})
 if removed!=(['포르노']if name=='general'else[]):result['failures'].append([name,'unexpected removed answers',removed])
 result['automaticChecks'][name]={'dictionaryLinked':checked,'baselineFullRecordPreserved':preserved,'new':len(rows)-preserved,'quarantined':removed,'legacyAdaptedCluesPreserved':legacyAdapted,'sha256':hashlib.sha256((BANK/(name+'.json')).read_bytes()).hexdigest()}
result['passed']=not result['failures'];(ART/'dictionary-linkage-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False,indent=2)[:12000])
if result['failures']:raise SystemExit(1)
