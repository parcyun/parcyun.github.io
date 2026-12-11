"""Append attributed real dictionary entries; never synthesize headwords or replace old meanings.
Run with the existing artifacts/lexicon-general/venv Python environment.
"""
from pathlib import Path
import json,re,collections,hashlib,html,nltk,shutil
ROOT=Path(__file__).resolve().parents[2];ART=Path('/Users/parcyun/Downloads/Codex/Artifacts/tenten-fixes-20261211/corpus-expansion');BANK=ROOT/'public/tentencross/lexicon'
ART.mkdir(parents=True,exist_ok=True);(ART/'baseline').mkdir(exist_ok=True)
NAMES=['general','english','korean-subject','math','science','social']
for name in NAMES:
 p=ART/'baseline'/(name+'.json')
 if not p.exists():shutil.copyfile(BANK/(name+'.json'),p)
load=lambda p:json.loads(Path(p).read_text());baseline={n:load(ART/'baseline'/(n+'.json'))for n in NAMES}
BANDS={'easy':'초1-2','med':'초3-6','hard':'중','challenge':'고'}
SENSITIVE=re.compile(r'놀리는 말로|낮잡|비속|비하|욕설|욕하는|상스럽|성교|성관계|성행위|성욕|성적 쾌감|성적인 자극|성적 욕|자위행위|음경|음부|생식기|성기[를가는]|사정액|정액|매춘|매음|음란|강간|수간|살정|포르노|남녀가 관계|환각제|마약')
PROPER=re.compile(r'사람의 성씨|성씨의 하나|사람 이름|나라 이름|도시 이름|나라의 이름|도시의 이름|시의 하나|도의 하나|왕조의 이름|재위|[0-9]{3,4}년|약칭|준말|옛말|옛 이름|고어|방언|사투리')
EXCLUDE=set('정절 부산 약물 위해 인지 대한 도록 보이 버리 마시 가장 하나 우리 섹스 아편 대마초 코카인 헤로인 필로폰'.split())
FORMAL_WORDS=set('형이상학 인식론 존재론 실존주의 이성주의 경험론 합리주의 공리주의 이기주의 이타주의 허무주의 현실주의 낭만주의 사실주의 상징주의 자연주의 상대주의 절대주의 개념화 일반화 추상화 정당성 정합성 인과관계 필연성 개연성 보편성 특수성 객관성 주관성 동일성 배타성 상보성 가역성 비가역성 양가성 모순율 배중률 연역법 귀납법 유추법 변증법 삼단논법 패러다임 반증 정언명령 이율배반 독과점 공공재 생산성 기회비용 인플레이션 디플레이션 환원주의 방법론 목적론 유물론 관념론 경험주의 실증주의 해석학 인문학 기호학 음운론 형태론 통사론 의미론 화용론 규범성 보수주의 자유주의 민족주의 제국주의 식민주의 구조주의 배금주의 민주정 자본론 소급효 위헌성 형평성 권력분립 삼권분립 법치주의'.split())
FORMAL_DEF=re.compile(r'학설|철학|이론|논리|원리|법칙|정책|체제|정당성|추상|사상|주의를|자본|제도|정량|가설|실증|분석|조직적|구조적|본질|규범|원자|분자|유전|생물학|물리학|화학')
CONCRETE_ROOT={'삶','식생활','주생활','의생활','동식물','스포츠'}
CONCRETE_SUB={'신체 부위','신체 내부 구성','신체 행위','사람의 종류','직업','교통 수단','교통 이용 장소','여가 시설','생활 용품','조리 도구','학습 관련 사물','학교 시설','의복 종류','음식 종류'}
ABSTRACT_ROOT={'개념','정치와 행정','경제 생활','교육','문화','과학'}
elementary={w['a']for n in ['korean-subject','math','science','social']for w in baseline[n]if w['level']in['easy','med']}
def ko_level(d):
 a,q,cat=d['a'],d['q'],d['semantic'];root=cat.split(' > ')[0]
 if a in elementary:return 'med','existing-elementary-concept'
 if a in FORMAL_WORDS:return 'challenge','curated-abstract-academic-headword'
 # Positive complexity evidence, rather than a catch-all hard fallback.
 if (root in ABSTRACT_ROOT or cat=='인간 > 인지 행위') and (re.search(r'(주의|이론|학설|철학|론)$',a)or(a.endswith('학')and re.search('학문|연구하는|연구의 한 분야',q))or re.search('학설|철학|이론|논리|추상|이데올로기|인과관계|법칙',q)):
  return 'challenge','abstract-academic-formal-meaning'
 if d['frequency']>=4 and d['vocabLevel']in['초급','중급']:return 'med','familiar-meaning-frequency-support'
 concrete=root in CONCRETE_ROOT or any(x in cat for x in CONCRETE_SUB)
 if concrete:return 'med','concrete-everyday-or-observation-vocabulary'
 technical=re.search('법률|법령|형법|헌법|학문|분석|사상|계층|재정|금융|자본|증권|채무|외환|화학|물리학|유전|광학|공학|정치|체제|정책|회계|수사법|문법',q)
 if root in ABSTRACT_ROOT and technical:return 'hard','positive-specialist-or-abstract-definition'
 return 'med','general-noun-not-claimed-advanced'
kr=load(ROOT/'artifacts/lexicon-general/krdict-candidates.json');prior_ko={w['a']for w in baseline['general']};kr_source={d['a']:d for d in kr};eligible=[]
for d in kr:
 if d['a']in prior_ko or d['a']in EXCLUDE or d['pos']!='명사' or not d['semantic'] or d['semantic'].startswith('종교'):continue
 if not re.fullmatch('[가-힣]{2,5}',d['a'])or not 7<=len(d['q'])<=160 or SENSITIVE.search(d['a']+' '+d['q'])or PROPER.search(d['q']):continue
 q=html.unescape(re.sub('<[^>]+>','',d['q'])).strip()
 if d['a']in q:continue
 level,reason=ko_level(d);eligible.append({**d,'q':q,'newLevel':level,'reason':reason})
# High-level additions come first; concrete headwords stay in med rather than being
# mislabeled as difficult just because a frequency list does not contain them.
order={'challenge':0,'hard':1,'med':2}
eligible.sort(key=lambda d:(0 if d['a']in FORMAL_WORDS else 1,order[d['newLevel']],-d['frequency'],d['a']))
ko_goal=15401
if len(eligible)+len(prior_ko)<ko_goal:raise ValueError(('Insufficient real Korean nouns',len(eligible),ko_goal))
ko_add=[]
for d in eligible[:ko_goal-len(prior_ko)]:
 level=d['newLevel'];ko_add.append({'id':f"general-krdict-{d['id']}-s{d['sense']}",'a':d['a'],'q':d['q'],'level':level,'gradeBand':BANDS[level],'semesters':[1,2],'subject':'korean','source':{'title':'국립국어원 한국어기초사전','url':'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo='+str(d['id']),'license':'CC-BY-SA-2.0-KR','entryId':str(d['id']),'senseId':str(d['sense']),'originalDefinition':kr_source[d['a']]['q'],'learnerGrade':d['vocabLevel'],'semanticCategory':d['semantic']},'review':{'meaning':'dictionary-match-automated','difficulty':'editorial-rule','humanReview':'not-reviewed','difficultyBasis':d['reason'],'ruleVersion':'20261211'}})
# The WordNet inventory retains exact lower-case lemma membership and the most
# frequently tagged permitted sense. It is not restricted to MOE basic vocabulary.
nltk.data.path.insert(0,str(ROOT/'artifacts/lexicon-general/nltk_data'));from nltk.corpus import wordnet as wn
en_pool=load(ART/'english-wordnet-candidates.json');prior_en={w['a']for w in baseline['english']};en_add=[]
EN_REJECT=re.compile(r'^(ASS|ASSES|BUTT|BOOBS|GONAD|HORNY|COIT|COONS|CRACK|DOPE|FAGS|PRICK|PUBES|PUSSY|RAPES|SMUT|SPERM|TURD|WANK|WHORE|DILDO|DICKS)$')
EN_BAD=re.compile(r'racial|ethnic slur|an offensive|an insulting|uneducated|usually offensive|drug addict|cocaine|marijuana|cannabis|heroin|prostitut|erotic|pornograph|suicide|feces|excrement|urine|anus',re.I)
EN_ABSTRACT={'noun.cognition','noun.communication','noun.attribute','noun.state','noun.act','noun.process','noun.relation','noun.quantity','noun.possession'}
EN_CONCRETE={'noun.animal','noun.artifact','noun.food','noun.body','noun.plant','noun.location','noun.person','noun.time'}
ABBREVIATIONS=set('MS LV PES LAT SUPRA INFRA THOU LEA JUDAS FREAK COMP DEB GIMP LAZAR LEPER MANUS NEE BURG NISI VIZ ERGO RETRO HIC LOCUM NUNC CWT LTD PHD DDT LSD MRI DNA RNA ASCII HTTP HTML SQL'.split())
DERIVATION_CACHE={}
def self_definition(a,q):
 word=a.lower()
 for token in re.findall('[a-z]+',q.lower()):
  if token not in DERIVATION_CACHE:DERIVATION_CACHE[token]={wn.morphy(token,p)for p in ['n','v','a','r']}
  if word==token or word in DERIVATION_CACHE[token]:return True
 return False
remaining=[]
for d in en_pool:
 if d['a']in prior_en or len(d['a'])==2 or d['a']in ABBREVIATIONS or d['frequency']<2.5 or EN_REJECT.search(d['a'])or EN_BAD.search(d['q']):continue
 if re.search(r'Roman numeral|abbreviat|acronym|Latin|a manuscript|master.s degree|degree in|prefix|suffix|written above|written below',d['q'],re.I):continue
 if re.fullmatch('[IVXLCDM]+',d['a'])and d['lexname']=='noun.quantity':continue
 if d['a']in {'ACE','MEDIC'}:
  syn=wn.synset({'ACE':'ace.n.02','MEDIC':'medical_officer.n.01'}[d['a']]);d={**d,'q':syn.definition(),'synset':syn.name(),'lexname':syn.lexname(),'senseOverride':'representative-common-meaning-sample-correction'}
 if self_definition(d['a'],d['q']):continue
 remaining.append(d)
remaining.sort(key=lambda d:(-d['frequency'],-d['usage'],d['a']))
en_goal=4200
if len(remaining)+len(prior_en)<en_goal:raise ValueError(('Insufficient real English lemmas',len(remaining),en_goal))
for d in remaining[:en_goal-len(prior_en)]:
 if d['frequency']>=4 and d['lexname']in EN_CONCRETE:level='med';reason='frequent-concrete-English-lemma'
 elif d['frequency']>=3.5:level='hard';reason='intermediate-literary-or-discursive-English-lemma'
 else:level='challenge';reason='less-frequent-advanced-English-lemma'
 q=d['q'][0].upper()+d['q'][1:];q=q if q[-1]in'.!?'else q+'.'
 en_add.append({'id':'english-wn-'+d['a'].lower(),'a':d['a'],'q':q,'level':level,'gradeBand':BANDS[level],'semesters':[1,2],'subject':'english','source':{'title':'Princeton WordNet 3.0','url':'https://wordnet.princeton.edu/','license':'WordNet-3.0','entry':d['a'].lower(),'synset':d['synset'],'originalDefinition':d['q'],'lexicalCategory':d['lexname'],'curriculumMembership':'not-claimed; advanced general English extension',**({'senseSelection':d['senseOverride']}if 'senseOverride'in d else{})},'review':{'meaning':'dictionary-match-automated','difficulty':'editorial-rule','humanReview':'not-reviewed','difficultyBasis':reason,'ruleVersion':'20261211'}})
(ART/'quarantined-baseline.json').write_text(json.dumps({'reason':'Explicit parent-authorized school-use exclusion; retained source archive, excluded from runtime','records':[w for w in baseline['general']if w['a']=='포르노']},ensure_ascii=False,indent=2)+'\n')
# Append only: all baseline source, clue and difficulty records are initially retained.
for name,new in [('general',ko_add),('english',en_add)]:
 old=[w for w in baseline[name] if not(name=='general'and w['a']=='포르노')];merged=old+new;assert len({w['a']for w in merged})==len(merged);assert len({w['id']for w in merged})==len(merged)
 (BANK/(name+'.json')).write_text(json.dumps(merged,ensure_ascii=False,indent=2)+'\n')
summary={'version':'20261211','scope':'general Korean nouns and general English; no source headwords are generated by combination','baseline':{n:len(baseline[n])for n in NAMES},'banks':{},'humanReview':'New records are automatically dictionary-matched; no claim of manual review. Independent human-readable model sample review is recorded separately.'}
sets=[]
for name in NAMES:
 rows=load(BANK/(name+'.json'));sets.append({w['a']for w in rows});summary['banks'][name]={'count':len(rows),'added':len({w['a']for w in rows}-{w['a']for w in baseline[name]}),'removed':sorted({w['a']for w in baseline[name]}-{w['a']for w in rows}),'levels':dict(collections.Counter(w['level']for w in rows)),'newLevels':dict(collections.Counter(w['level']for w in rows if w['a']not in{b['a']for b in baseline[name]}))}
summary['total']=sum(x['count']for x in summary['banks'].values());summary['union']=len(set.union(*sets));summary['baselineUnion']=len(set.union(*({w['a']for w in rows}for rows in baseline.values())))
(ART/'expansion-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False,indent=2))
