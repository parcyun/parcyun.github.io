#!/usr/bin/env python3
"""Build reviewed STEM lexica from official NIKL definitions and MOE 2022 standards.
Run from repository root; the candidate manifests are deliberately explicit, not
an unbounded assignment of arbitrary dictionary nouns to school subjects.
After this script run scripts/lexicon/finalize-stem.py before compiling or publishing.
"""
import collections, hashlib, html, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'artifacts/lexicon-stem'
CORPUS=Path('/Users/parcyun/Downloads/Codex/Artifacts/tenten-corpus-20261209')
OUT=ROOT/'public/tentencross/lexicon'
MOE='https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=141&boardSeq=93458&lev=0'
LICENSE='CC BY-SA 2.0 KR'
lex=json.loads((ART/'krdict-lookup.json').read_text())
details=json.loads((ART/'stdict-math-senses.json').read_text())
extra_senses=collections.defaultdict(list)
for item in json.loads((ART/'stdict-science-senses.json').read_text()):
 for sense in item.get('senses',[]):extra_senses[item['query']].append(dict(**sense,id=item['id']))
math_senses=collections.defaultdict(list)
for item in details:
 for sense in item.get('senses',[]):math_senses[item['query']].append(dict(**sense,id=item['id']))
std={x['query']:x for path in ['stdict-math.json','stdict-math-extra.json','stdict-science-high.json'] for x in json.loads((ART/path).read_text())}
overrides=json.loads((ROOT/'scripts/lexicon/stem-review-overrides.json').read_text())
groups=json.loads((ROOT/'scripts/lexicon/stem-curated-groups.json').read_text())
standards={s:json.loads((CORPUS/'stem'/f'{s}-standards.json').read_text()) for s in ['math','science']}
lookup={x['code']:x for rows in standards.values() for x in rows}
# POS/sense exceptions were reviewed against each source, not inferred from answer spelling.
meaning_keywords={
'전사':{'과학':['디엔에이','유전 정보']},'전위':{'과학':['전기장','전하']},'양자':{'과학':['에너지의 최소량']},'소비자':{'과학':['생태계']},'생산자':{'과학':['독립 영양']},'대장':{'과학':['소장','항문']},'평형':{'과학':['합력','정지','힘']},'부정':{'수학':['명제','그렇지','판단']},'기후':{'과학':['여러 해','평균']},'전장':{'수학':['길이']},'전폭':{'수학':['너비','폭']},'장단':{'수학':['길고','길이','짧음']},'미화':{'수학':['미국','달러']},'절세':{'수학':['세금']},'직구':{'수학':['외국','구매']},'지구':{'과학':['셋째 행성']},'침식':{'과학':['깎는']},'온천':{'과학':['솟아나오는 샘']},'진도':{'과학':['지진']},'호수':{'과학':['큰 못']},'승화':{'과학':['고체','기체']},'서리':{'과학':['수증기']},'대설':{'과학':['아주 많이']},'풍속':{'과학':['바람']},'전선':{'과학':['기단']},'냉대':{'과학':['온대','한대']},'조수':{'과학':['바닷물']},'파랑':{'과학':['물결']},'일식':{'과학':['태양']},'운동':{'과학':['물체']},'진동':{'과학':['흔들려 움직임']},'평형':{'과학':['저울대']},'기도':{'과학':['숨','공기']},'내막':{'과학':['몸속']},'내장':{'과학':['척추동물']},'장기':{'과학':['몸속']},'대장':{'과학':['항문','소장']},'소화기':{'과학':['음식물']},'촉각':{'과학':['피부']},'반응':{'과학':['자극','태도']},'태반':{'과학':['자궁','임신']},'수분':{'과학':['꽃','화분']},'태생':{'과학':['새끼']},'유전':{'과학':['세대','생김새']},'기생':{'과학':['영양분']},'밀도':{'과학':['부피당']},'하수':{'과학':['더러운 물']},'오수':{'과학':['더러운 물']},'교류':{'과학':['전류']},'강산':{'과학':['수소 이온']},'부식':{'과학':['금속']},'연기':{'과학':['불에']},'조사':{'과학':['살펴보거나']},'통계':{'과학':['횟수','체계']},'시험관':{'과학':['과학 실험']},'파동':{'과학':['물리적인']},'반사':{'과학':['자극','신체']},'냉각':{'과학':['감각','냉점']},'양수':{'과학':['나무','햇볕']},'음수':{'과학':['나무','그늘']},'분수':{'수학':['분자','분모']},'나머지':{'수학':['나눗셈']},'수정':{'과학':['생식 세포','정자','난자']},'이자':{'과학':['소화','인슐린','호르몬']},'대장':{'과학':['창자']},'기관':{'과학':['생물','몸을 구성']},'시점':{'수학':['순간']},'분자':{'수학':['분수','분모'],'과학':['원자','물질']},'소수':{'수학':['분모가','분수로','소수점']},'가정':{'수학':['참','명제','조건']},'조건':{'수학':['전제','가정','일정한']},
'충전':{'과학':['전기','축전']},'고도':{'수학':['높이'],'과학':['높이']},'황사':{'과학':['중국','모래바람']},'파동':{'과학':['진동','매질']},'풍력':{'과학':['바람']},
'일차':{'수학':['차수','일차']},'이차':{'수학':['차수','제곱']},'차수':{'수학':['다항식','항','지수']},'수열':{'수학':['수','차례']},'정수':{'수학':['분수','음의','자연수']},
'변수':{'수학':['일정한','변하'],'과학':['변하']},'행렬':{'수학':['수','직사각형']},'수선':{'수학':['직각','수직']},'변량':{'수학':['변수','변하']},
'허수':{'수학':['제곱','복소수']},'진수':{'수학':['로그']},'공리':{'수학':['증명','명제']},'전개':{'수학':['다항식','수식','식']},'계수':{'수학':['문자','상수'],'과학':['수']},
'상수':{'수학':['변하지','정해진','수']},'반사':{'과학':['빛','파동']},'굴절':{'과학':['빛','방향']},'환원':{'과학':['산소','전자']},'산화':{'과학':['산소','전자']},
'가열':{'과학':['열']},'복사':{'과학':['열','전자기파']},'전도':{'과학':['열','전기']},'감각':{'과학':['자극','감각 기관']},'수용기':{'과학':['자극']},
'종자':{'과학':['씨']},'수술':{'과학':['꽃','꽃밥']},'암술':{'과학':['꽃','씨방']},'기관':{'과학':['생물','부분','호흡']},'조직':{'과학':['세포']},'수정':{'과학':['정자','난자']},
'전기':{'과학':['전자','물질']},'정전기':{'과학':['전기']},'자기':{'과학':['자석','성질']},'주기':{'과학':['반복']},'위성':{'과학':['행성']},'유성':{'과학':['천체']},
'흑점':{'과학':['태양']},'양극':{'과학':['전지','전류']},'음극':{'과학':['전지','전류']},'등급':{'과학':['별']},'기단':{'과학':['공기']},
'원시':{'과학':['눈','물체']},'공전':{'과학':['천체','행성']},'자전':{'과학':['천체','축']},'반감기':{'과학':['반','절반']},'운동량':{'과학':['질량','속도']},
'평형':{'과학':['힘','안정','변화']},'압각':{'과학':['눌리']},'온각':{'과학':['따뜻','온도']},'음성피드백':{'과학':['변화']},'염기':{'과학':['산','수산화','화합물']},
'이온':{'과학':['전자','원자']},'탄산':{'과학':['이산화 탄소']},'지라':{'과학':['장기']},'조류':{'과학':['척추동물','식물','새']},'파리':{'과학':['곤충']},
'네온':{'과학':['기체','원소']},'인상':{'수학':['올림','높임']},'인하':{'수학':['내림','낮춤']},'가산':{'수학':['더함']},'감산':{'수학':['뺌']},
'금리':{'수학':['이자']},'기하':{'수학':['도형']},'대수':{'수학':['문자','수학']},'백분위':{'수학':['백','분포']},'반달':{'수학':['보름']},'기원':{'수학':['연대','햇수']},
'단리':{'수학':['이자']},'복리':{'수학':['이자']},'수입':{'수학':['외국','돈']},'지출':{'수학':['돈']},'현금':{'수학':['돈']}
}
ban_math=set('각의 집합의 로그의 반닫힌 반열린 접한다 미분가능 비교하는양 일치한다 나누어떨어진다 양의부호 음의부호'.split())
# These are teaching phrases, not dictionary lemmas; retain only where a usable
# independently attested definition exists, instead of inventing a definition.
manual_drop_science=set('증산 단층 종파 산지 강수 복사 전도 한대 빙상 조석 사리 조금 황도 신성 들숨날숨 가슴패기 네발 말똥 모골 새대가리 새말 단세포 과망가니즈산 석면망 미물 미역 항문 해골 기혈 선혈 늑막 심장부 오장 오장육부 젖줄 전립선'.split())
# Explicit high-school overrides prevent familiar-looking advanced terminology
# being assigned to middle school solely by its containing topic.
high_science={
'12생과02-01':'활동전위 탈분극 재분극 시냅스 축삭돌기 가지돌기 수초 신경절',
'12생과02-04':'호르몬 항상성 갑상선 내분비샘 부신 뇌하수체 이자 갑상샘 인슐린 글루카곤 아드레날린 티록신 성장호르몬 생장호르몬 분비샘 혈당량 혈당 체온조절 삼투압 옥시토신 에스트로젠 테스토스테론',
'12세포01-03':'핵막 세포소기관 소포체 골지체 리소좀 중심립 중심체 섬모 편모 리보솜',
'12유전02-01':'전사 번역 코돈 안티코돈 유전암호 유전자발현',
'12유전03-03':'플라스미드 제한효소 형질전환 생명공학 유전자치료 유전자검사 유전체',
'12생과01-07':'생태지위 생물량 천이 극상 양수 음수 우점종 지표종',
'12세포03-06':'광반응 암반응 명반응 캘빈회로 광분해 탄소고정 보상점 광포화점',
'12역학01-01':'분력 구심력 원심력 관성력 비탄성충돌 탄성충돌 질량중심 토크',
'12역학02-05':'엔트로피',
'12역학02-03':'열역학 내부에너지 열저장고',
'12물리01-06':'열기관 열효율',
'12전자01-01':'전위 전기력선',
'12전자01-04':'로런츠힘',
'12전자02-04':'광전효과 광전자 광자',
'12물리03-04':'양자 에너지준위',
'12물리03-01':'간섭 보강간섭 상쇄간섭',
'12전자02-01':'회절 중첩',
'12역학03-05':'정상파 공진 공명 맥놀이',
'12물에03-01':'엔탈피 반응엔탈피 생성열',
'12물에04-04':'활성화에너지 활성화장벽 촉매 정촉매 부촉매 반응속도 속도상수',
'12화학03-01':'가역반응 비가역반응 정반응 역반응 화학평형 동적평형',
'12화학03-02':'평형상수',
'12화학03-04':'평형이동',
'12화학04-04':'중화적정 적정 종말점 당량점',
'12반응01-03':'완충용액',
'12화학01-02':'몰수 몰농도 몰질량 몰부피 아보가드로',
}
word_high={w:code for code,ws in high_science.items() for w in ws.split()}
word_high.update({'세포':'9과02-01','체세포':'9과21-01','조직':'9과02-02','개체':'9과02-02','군집':'12생과01-07','생태계':'12생과01-06','유전자':'12생과03-01','염색체':'12생과03-01','유전':'9과21-04','형질':'9과21-04','우성':'9과21-04','열성':'9과21-04','순종':'9과21-04','잡종':'9과21-04','돌연변이':'12유전01-04','복제':'12유전01-07','방추사':'12생과03-02','핵형':'12생과03-01','표현형':'12유전01-01','유전자형':'12유전01-01','밀도':'9과08-01','용해':'6과03-01','용매':'6과03-01','용액':'6과03-01','농도':'6과03-03','혼합물':'6과05-01','증류':'9과08-03','거름':'6과05-02','여과':'6과05-02','추출':'9과08-03','부식':'12반응02-01','편도선':'12생과02-05','양수':'12생과01-07','음수':'12생과01-07','비열':'9과03-03','전하':'9과14-01','촉매':'12물에04-04','효소':'12세포02-03','생성물':'12화학01-03','계수':'12화학01-03','화석':'6과01-02','지층':'6과01-01'})
meaning_keywords['대장']={'과학':['소장','항문']}
meaning_keywords['반사']={'과학':['자극','신체']}
meaning_keywords['파동']={'과학':['물리적인 상태']}
def clean(s):
 s=html.unescape(re.sub('<[^>]+>','',s));s=re.sub(r'\s+',' ',s).strip()
 return s

def choose(word,subject,category=None):
 candidates=[]
 if subject=='수학' and word in math_senses:
  for sn in math_senses[word]:
   d=clean(sn['definition']);d=re.split(r'(?<=[.!?])\s+',d)[0]
   if len(d)>8:candidates.append((200+sum(12 for k in meaning_keywords.get(word,{}).get(subject,[]) if k in d),0,d,dict(title='국립국어원 표준국어대사전',url=f"https://kdict.korean.go.kr/standard/search/searchView.do?wordNo={sn['id']}&searchKeywordTo=3",license=LICENSE)))
 for sn in extra_senses.get(word,[]):
  cats=['생명','의학','물리','화학','전기·전자','식물','동물','지구'] if subject=='과학' else ['철학','수학','경제']
  if sn['category'] in cats:
   preferred={'전사':['생명'],'전위':['전기·전자'],'양자':['물리'],'냉각':['의학'],'생산자':['생명'],'소비자':['생명'],'중심체':['생명'],'편모':['생명']}
   if subject=='과학' and word in preferred and sn['category'] not in preferred[word]:continue
   d=clean(sn['definition']);score=200+sum(12 for k in meaning_keywords.get(word,{}).get(subject,[]) if k in d)
   if subject=='수학' and word=='정의' and sn['id']=='294654':score+=200
   if subject=='수학' and word=='대우' and sn['id']=='80870':score+=200
   if subject=='수학' and word=='탄력성' and sn['category']=='경제':score+=200
   candidates.append((score,0,d,dict(title='국립국어원 표준국어대사전',url=f"https://kdict.korean.go.kr/standard/search/searchView.do?wordNo={sn['id']}&searchKeywordTo=3",license=LICENSE)))
 for e in lex.get(word,[]):
  if e['pos'] not in ['명사','수사','품사 없음','품사없음','없음',None]:continue
  for sn in e['senses']:
   d=clean(sn['definition']);score=0
   if category and (e['semantic']==category or (category.endswith(' >') and e['semantic'].startswith(category))):score+=100
   keys=meaning_keywords.get(word,{}).get(subject,[])
   score+=sum(12 for k in keys if k in d)
   if subject=='수학' and e['semantic']=='개념 > 수':score+=40
   if subject=='수학' and e['semantic']=='교육 > 학문 용어':score+=10
   if subject=='수학':score+=sum(2 for k in ['수학','수식','다항식','도형','분수','함수','직선','수량'] if k in d)
   if subject=='과학':score+=sum(1 for k in ['생물','물질','세포','원자','전기','에너지','빛','지구','천체'] if k in d)
   if '비유적으로 이르는 말' in d or '속되게' in d:score-=20
   if d.startswith('→') or not d or '<img' in sn['definition']:continue
   candidates.append((score,-int(sn.get('senseId','1') or 1),d,dict(title='국립국어원 한국어기초사전',url=f"https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo={e['id']}",license=LICENSE)))
 for e in std.get(word,{}).get('items',[]):
  d=clean(e.get('sense',{}).get('definition',''))
  if not d or '<img' in e.get('sense',{}).get('definition','') or '→' in d:continue
  keys=meaning_keywords.get(word,{}).get(subject,[])
  score=sum(12 for k in keys if k in d)
  score+=sum(2 for k in ['수학','수식','다항식','도형','분수','함수','직선'] if k in d)
  candidates.append((score,-5,d,dict(title='국립국어원 표준국어대사전',url=e['sense']['link'],license=LICENSE)))
 return max(candidates,key=lambda x:x[:2])[2:] if candidates else None

def grade(code):
 return '초1-2' if code.startswith('2수') else '초3-6' if code.startswith(('4수','6수','4과','6과')) else '중' if code.startswith('9') else '고'
def level(g):return {'초1-2':'easy','초3-6':'med','중':'hard','고':'challenge'}[g]
def record(word,subject,meaning,source,code,reason,kind='context',alignment='supporting',codes=None):
 st=lookup[code];g=grade(code)
 original=meaning
 if word in overrides[subject]:meaning=overrides[subject][word]
 if word not in overrides[subject]:meaning=re.split(r'(?<=[.!?])\s+',meaning)[0]
 source=dict(source,originalDefinition=original)
 if subject=='수학' and word in ['공역','변이성']:source=dict(title='교육부 2022 개정 수학과 교육과정에 근거한 자체 풀이',url=MOE,license=LICENSE,adaptation='교육과정의 개념·맥락에 근거하여 직접 작성')
 if subject=='과학' and word in ['번역','계수','유기물','무기물','열효율']:source=dict(title='교육부 2022 개정 과학과 교육과정에 근거한 자체 풀이',url=MOE,license=LICENSE,adaptation='해당 성취기준의 개념과 학습 맥락에 근거하여 직접 작성',dictionaryReference=source)
 if word in overrides[subject]:source['adaptation']='뜻과 학습 맥락을 검토한 풀이 재서술'
 return dict(id=('math' if subject=='수학' else 'science')+'-'+hashlib.sha256(word.encode()).hexdigest()[:12],a=word,q=meaning,level=level(g),gradeBand=g,semesters=[1,2],subject=subject,curriculum=dict(version='2022',domain=st['domain'],standardCodes=codes or [code],evidenceUrl=MOE,evidenceText=st['text'],alignment=alignment,semesterBasis='cross-semester',linkReason=reason,vocabularyType=kind),source=source,review=dict(meaning='source-checked',curriculum='reviewed',difficulty='editorial'))

rows={'수학':{},'과학':{}};missing=[]
# Parse each core term in the context of its actual achievement-standard section.
text=(CORPUS/'parsed/math.md').read_text()
section=[];domain='';term_evidence={}
for line in text.splitlines():
 if re.match(r'^\([0-9]+\) ',line):domain=line;section=[]
 m=re.match(r'^\[([0-9]{1,2}[^\[\]]+?-[0-9]{2})\]\s*(.+)',line)
 if m and m[1] in lookup:section.append(m[1])
 for termlist in re.findall(r'용어와 기호로 [‘\'](.+?)[’\'].*?다룬다',line):
  for raw in re.split('[,()]',termlist):
   raw=raw.strip();w=raw.replace(' ','')
   if re.fullmatch('[가-힣 ]+',raw or '-') and 2<=len(w)<=5 and w not in ban_math and section:
    term_evidence.setdefault(w,dict(codes=section.copy(),line=line,raw=raw))
for w,info in term_evidence.items():
 d=choose(w,'수학')
 if not d:missing.append(dict(subject='수학',word=w,kind='core',reason='no usable source definition'));continue
 codes=info['codes'];code=next((c for c in codes if w in lookup[c]['text'].replace(' ','')),codes[0])
 r=record(w,'수학',*d,code,'교육과정의 해당 영역 ‘용어와 기호’ 목록에 직접 제시된 표현이다.','core','direct')
 r['curriculum']['termEvidence']=info['line'];rows['수학'][w]=r
# Explicit context groups are curated, not unrestricted semantic-category imports.
for group in groups:
 subject=group['subject'];default=group['code']
 if default not in lookup:raise ValueError('invalid standard '+default)
 for w in group['words']:
  if subject=='과학' and group['key']=='cells-genes' and w in ['전기','중기','후기','말기']:continue
  if subject=='과학' and group['key']=='ecology' and w=='밀도':continue
  if subject=='수학' and group['key']=='measurement' and w=='대략':continue
  if not re.fullmatch('[가-힣]{2,5}',w) or w in rows[subject] or (subject=='과학' and w in manual_drop_science):continue
  category=group.get('category')
  if subject=='수학' and group['key']=='calendar':category='개념 > 시간'
  if subject=='수학' and group['key']=='position':category='개념 > 위치 및 방향'
  if subject=='수학' and group['key'] in ['currency','interest','tax','economic-data','calculation-context']:category='경제 생활 >'
  if subject=='과학' and group['key']=='body-organs':category='인간 > 신체 내부 구성'
  d=choose(w,subject,category)
  if not d:missing.append(dict(subject=subject,word=w,kind=group['key'],reason='no usable source definition'));continue
  code=word_high.get(w,default) if subject=='과학' else default
  if code not in lookup:raise ValueError('invalid standard '+code)
  # For science, use a directly named standard within the same topic/course;
  # do not silently infer grades from dictionary learner proficiency levels.
  aligned='supporting'
  if subject=='과학' and w not in word_high and group['key'] not in ['animal-observation','plant-observation','small-animals','animal-parts','landforms']:
   prefix=default.split('-')[0]
   direct=[st for st in standards['science'] if st['code'].split('-')[0]==prefix and w in st['text'].replace(' ','')]
   if direct:code=direct[0]['code'];aligned='direct'
  r=record(w,subject,*d,code,group['reason'],group['key'],aligned)
  # All upper-school vocabulary remains upper-school. The elementary science
  # difficulty label is editorial; there are no invented grades 1–2 standards.
  if subject=='과학' and grade(code)=='초3-6' and group['key'] in ['animal-observation','plant-observation','small-animals','animal-parts','landforms']:r['level']='easy'
  rows[subject][w]=r
OUT.mkdir(parents=True,exist_ok=True)
for subject,name in [('수학','math'),('과학','science')]:
 records=list(rows[subject].values());(OUT/f'{name}.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
 print(subject,len(records),dict(collections.Counter(r['curriculum']['vocabularyType'] for r in records)),dict(collections.Counter(r['gradeBand'] for r in records)))
(ART/'excluded-missing-definitions.json').write_text(json.dumps(missing,ensure_ascii=False,indent=2)+'\n')
for subject,name in [('수학','math'),('과학','science')]:
 (ART/f'{name}-review.tsv').write_text('\n'.join('\t'.join([r['a'],r['q'],r['gradeBand'],r['curriculum']['standardCodes'][0],r['curriculum']['vocabularyType']]) for r in rows[subject].values())+'\n')
