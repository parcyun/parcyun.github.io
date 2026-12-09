import json,hashlib,collections,re
from pathlib import Path
R=Path(__file__).resolve().parents[2];O=R/'public/tentencross/lexicon';C=Path('/Users/parcyun/Downloads/Codex/Artifacts/tenten-corpus-20261209')
standards={k:json.load(open(C/'stem'/f'{k}-standards.json')) for k in ['math','science']};index={s['code']:s for a in standards.values() for s in a}
courses=json.load(open(C/'stem/ebs/courses.json'))
def update(r,code,why=None):
 s=index[code];r['curriculum'].update(standardCodes=[code],domain=s['domain'],evidenceText=s['text'])
 if why:r['curriculum']['linkReason']=why
 r['gradeBand']='초1-2' if code.startswith('2수') else '초3-6' if code.startswith(('4수','6수','4과','6과')) else '중' if code.startswith('9') else '고'
 r['level']={'초1-2':'easy','초3-6':'med','중':'hard','고':'challenge'}[r['gradeBand']]
mathcode={'분자':'4수01-09','소수점':'4수01-12','기약분수':'6수01-06','기준량':'6수02-02','대칭축':'6수03-02','수선':'4수03-03','평행선':'4수03-03','대각선':'4수03-11','모선':'6수03-07'}
middle=set('정가 원가 단가 금액 총액 가격 거스름돈 잔돈 잔액 잔금 차액 차익 수익 이익 비용 금리 요금 기본요금 사용료 이용료 입장료 관람료 교통비 배송비 수수료 생활비 식비 대금 판매량 생산량 소비량 거래량 판매 구매 구입 할인 인상 인하 환불 반액 반값 수입액 지출액'.split())
# The same vocabulary can recur later. These selected monetary quantities are
# used as unknowns/constants when translating a situation to a linear equation.
middlewhy='가격·개수·비용을 미지수와 상수로 두고 일차방정식을 세워 푸는 실생활 문제에 쓰는 금액·수량·거래 표현이다.'
sciencecode={'수초':'4과03-02','반도체':'12물리03-05',
'광합성':'6과11-02','세포':'6과11-01','속력':'6과10-02','운동':'6과10-01','산성':'6과09-01','염기성':'6과09-01','산성화':'6과09-04','자전':'6과12-02','공전':'6과12-03','별자리':'4과13-03','태양':'4과13-02','태양계':'4과13-02','행성':'4과13-02','수성':'4과13-02','금성':'4과13-02','화성':'4과13-02','토성':'4과13-02','해왕성':'4과13-02','산소':'4과15-03','이산화탄소':'4과15-03','기온':'6과06-01','연소':'6과14-02','전기':'6과15-04','도체':'6과15-01','전구':'6과15-01','자석':'4과09-01','지구':'4과06-01','물질':'4과05-01','고체':'4과05-02','액체':'4과05-02','기체':'4과05-02','소리':'4과07-01','소음':'4과07-03','밀물':'4과06-03','썰물':'4과06-03','바다':'4과06-01','바닷물':'4과06-02','갯벌':'4과06-03','북극성':'4과13-03','북두칠성':'4과13-03','전선':'9과17-04','반사':'9과20-02','파동':'9과10-04','개체':'9과02-02','조직':'9과02-02','산성비':'6과09-04'}
counts={}
for name in ['math','science']:
 rows=json.load(open(O/f'{name}.json'))
 for r in rows:
  w=r['a']
  if name=='math':
   if w in mathcode:update(r,mathcode[w])
   if w in middle and r['curriculum']['vocabularyType']!='core':update(r,'9수02-04',middlewhy)
  else:
   if w in sciencecode:update(r,sciencecode[w])
   # Difficulty is editorial within the actual elementary grade band. Body
   # structures/landforms and harder observational terms are the next step up.
   if r['gradeBand']=='초3-6':
    easy_groups={'animal-observation','plant-observation','small-animals'}
    r['level']='easy' if r['curriculum']['vocabularyType'] in easy_groups else 'med'
    if w in set('침엽수 활엽수 관목 교목 개량종 다년생 두해살이 상록수 낙엽수 해조류 녹조류 해초 이끼 클로렐라 해조 품종 한해살이 양치류'.split()):r['level']='med'
  # Only exact, normalized words attested in EBS course keywords receive a
  # semester. Shared/absent evidence stays cross-semester, never index parity.
  sem=[];evidence=[]
  if r['gradeBand']=='초3-6':
   for c in courses:
    if c['subject']!=name:continue
    if w in {x.replace(' ','') for x in c['keywordTerms']}:
     sem.append(c['semester']);evidence.append(dict(title=c['courseTitle'],url=c['url'],grade=c['grade'],semester=c['semester'],keyword=w))
  if sem:
   r['semesters']=sorted(set(sem));r['curriculum']['semesterBasis']='textbook-unit';r['curriculum']['semesterEvidence']=evidence
  else:r['semesters']=[1,2];r['curriculum']['semesterBasis']='cross-semester'
  assert re.fullmatch('[가-힣]{2,5}',w) and w not in r['q'],(w,r['q'])
  assert r['curriculum']['standardCodes'][0] in index
 assert len({r['a'] for r in rows})==len(rows)
 (O/f'{name}.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
 counts[name]=dict(total=len(rows),coreCount=sum(r['curriculum']['vocabularyType']=='core' for r in rows),contextCount=sum(r['curriculum']['vocabularyType']!='core' for r in rows),alignment=dict(collections.Counter(r['curriculum']['alignment'] for r in rows)),levels=dict(collections.Counter(r['level'] for r in rows)),grades=dict(collections.Counter(r['gradeBand'] for r in rows)),semesters=dict(collections.Counter(str(r['semesters']) for r in rows)),singleSemesterCount=sum(len(r['semesters'])==1 for r in rows))
 print(name,counts[name])
# The official standards are supplied separately to make each record's code
# checkable; book evidence is supporting assignment, not a national semester rule.
cat=dict(version='2022',notice='교육부 고시 제2022-33호',evidenceUrl='https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=141&boardSeq=93458&lev=0',subjects=standards,semesterSources=[{k:c[k] for k in ['subject','grade','semester','id','url','lectureUrl','courseTitle','courseUploadDate','referenceSchoolYear','curriculumEvidence','lectureHtmlSha256']} for c in courses],semesterPolicy='EBS 2022 개정 강좌의 정확한 키워드 교집합만 학기 배정. 단어가 양 학기 또는 확인한 목차에 없으면 공통. 교육부 성취기준 자체는 학기를 지정하지 않음.')
(O/'curriculum-stem.json').write_text(json.dumps(cat,ensure_ascii=False,indent=2)+'\n')
provenance=dict(createdAt='2026-12-09',license='CC BY-SA 2.0 KR (사전 뜻풀이 및 그에 근거한 풀이)',counts=counts,definitionSources=[dict(title='국립국어원 한국어기초사전',url='https://krdict.korean.go.kr/download/downloadPopup',download='https://krdict.korean.go.kr/dicBatchDownload?seq=223',creationDate='2026-11-19',license='CC BY-SA 2.0 KR',licenseUrl='https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo'),dict(title='국립국어원 표준국어대사전',url='https://stdict.korean.go.kr/',license='CC BY-SA 2.0 KR',licenseUrl='https://www.korean.go.kr/front/page/pageView.do?page_id=P000508')],curriculumSources=[],method=['문서 분석은 Kordoc parse_pages로 수학265쪽·과학290쪽 전체 추출. 원문과 청크별 마크다운 보존.','수학 core는 해당 교육과정 용어와 기호 목록에서 추출. 수학 맥락 어휘는 수량·측정·위치·달력·금융 생활 문제와의 연계 사유를 별도 기록.','과학은 실제 성취기준에 연결되는 개념과 동식물 관찰 예시를 구분. 동물·식물 예시는 공식 필수 암기 용어라는 뜻이 아님.','사전의 단어 표제어만 사용하고 동음이의어 및 전문 분야별 뜻을 구분. 다의어 오류와 답이 포함된 풀이는 재서술, 불명확한 뜻은 제외.','사전 학습 등급을 학교 학년으로 대체하지 않음. 난이도는 편집 판단이며 학년군은 성취기준에 근거.','EBS2022개정 강좌 3·6학년 양 학기 키워드의 정확 교집합만 단일 학기 배정. 나머지 공통을 임의로 짝홀 배정하지 않음.','전문 뜻이 확인되지 않거나 대학 전문 개념을 무리하게 끼워 넣어야 하는 후보는 제외.'],limitations=['수학 전체 항목은 공식 수학 용어 목록이 아니다. 핵심 용어와 사용자가 허용한 생활·문제해결 맥락 어휘를 구분했다.','초등 과학은 별책9의 초3~6 성취기준에 연결된다. 초1~2 과학 성취기준을 만들지 않았다.','학기 분류는 확인한 EBS3·6학년 강좌의 어휘 근거 범위이며, 모든 출판사·학교의 진도나 전체 학년의 학기 배정과 일치한다고 주장하지 않는다.','사전의 출전 있는 용례와 이미지·음원 등 멀티미디어를 재사용하지 않았다.'])
for name,title,pages in [('math','[별책8] 수학과 교육과정.hwp',265),('science','[별책9] 과학과 교육과정.hwp',290)]:
 p=C/'sources'/title;md=C/'parsed'/f'{name}.md'
 provenance['curriculumSources'].append(dict(title=title,url=cat['evidenceUrl'],rawSha256=hashlib.sha256(p.read_bytes()).hexdigest(),parsedSha256=hashlib.sha256(md.read_bytes()).hexdigest(),pages=pages,parser='Kordoc parse_pages',truncated=False))
(O/'provenance-stem.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n')
