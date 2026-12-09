#!/usr/bin/env python3
"""Build licensed dictionary clues with audited, explicit 2022 curricular links.

Source snapshots are intentionally kept outside public/. School difficulty is
editorial, not the dictionary's foreign-language learner proficiency rating.
The final explicit classifier and attested core additions are applied in this
build; callers do not need a separate post-processing step.
"""
import argparse, collections, json, re, importlib.util
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = Path.home()/'Downloads/Codex/Artifacts/tenten-corpus-20261209/curriculum-humanities'
MOE='https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=141&boardSeq=93458&lev=0'
LIC='CC BY-SA 2.0 KR'
def words(s):return set(s.split())
# Exclusions cover inappropriate language, off-topic foreign-language grammar,
# opaque headwords and contextually ambiguous senses found during review.
EXCLUDE=words('''신데렐라 이몽룡 홍길동전 백선 대계 명시 은유적 자전적 가공적 희극적 문학적 영어 일본어 중국어 스페인어 프랑스어 독일어 러시아어 일어 이탈리아어 아랍어 불어 포르투갈어 체코어 폴란드어 덴마크어 독어 스웨덴어 이태리어 베트남어 루마니아어 몽골어 에스파냐어 네덜란드어 노르웨이어 헝가리어 스펠링 미래형 현재형 진행형 가정법 부정사 소유격 목적격 호격 능동태 수동태 수동형 마크 리스트 욕설 막말 음담 음담패설 육두문자 욕지거리 반말지거리 거짓부렁 군소리 잡소리 끽소리 흰소리 고린내 탄내 관능 관능미 관능적 개떡 겁대가리 꿍꿍이 꿍꿍이속 최애 개판 대수 삼강오륜 나무람 겉말 수사 수학 도강 동상 공학 사역 고배 간수 사유 사기 시장 지경 공화 공보 교부 저조 관제 실정 대남 대북 주한 대권 석권 남침 북침 간첩 첩자 암살 고문 살인 강간 성폭행 음란 포르노 매춘 매음 간통 윤락 성추행 강제추행 자살 살해 살상 학살 처형 참수 사형 총살 폭살 분신 약탈 인질 테러리스트 폭력배 조폭 깡패 건달 불한당 날강도 흉악범 범죄자 성범죄 아편 마약 독극물 노예매매 밀매 장물 도박 판돈 노름 타짜 납치 유괴 강탈 갈취 공갈 협박 사기꾼 협잡꾼 불륜 불구 장애자 불구자 흉년 흉작 참사 지로 오더 옵션 알바 돈벌이 공짜 포탈 차명 비자금 뒷돈 뇌물 쌍방 왕년 별수 몽매 무지몽매 병리학 실성 광기 광란 최면술 초능력 심령 투시 세뇌 미혹 망상 과대망상 무아지경 무아경 음기 태기 취기 욕지기 이탓저탓 불문가지 불문곡직 유일무이 불가사의 비몽사몽 천리안 눈뜬장님 철딱서니 정신머리 바보짓 골칫거리 미관상 밤눈 첫눈 상명 사의 필독''')
KO_COG=words('''생각 필요 마음 확인 계획 결정 이해 기억 반응 분석 고려 가치 고민 개념 경험 정의 상상 목표 주의 예상 동의 인식 지식 판단 구분 의심 확정 신뢰 체험 추억 환상 추정 오해 파악 수용 아이디어 예측 관점 가상 반영 진보 오류 우려 확신 전형 이치 자문 적합 지향 추측 의문 결심 진상 착각 용인 자아 간주 합리 도리 이념 전제 반성 노하우 견해 구별 규명 신념 재고 시야 짐작 마음속 작정 영문 세계관 본능 각오 의외 신임 모순 도모 편견 맥락 염려 취지 창의 객관 유대 관념 동경 식별 의거 중점 미시 표본 추리 일리 표적 각성 다짐 이타 절제 모토 암시 단정 납득 사관 몰입 소망 야망 대의 실감 감안 유의 깨달음 자취 명목 용납 고안 회상 관심사 누락 악의 경이 모방 자각 가치관 기억력 각인 분별 불신 명상 몰두 공허 해답 뜻밖 이의 미정 아이러니 탐욕 직관 미지 혼동 예감 대입 이지 단면 실증 신조 모색 고찰 한눈 착오 야심 불완전 거시 요령 결단 꿈속 공상 도출 열망 간과 사고방식 소견 로망 불의 사려 미신 자의 조짐 진의 망각 속죄 진부 차질 예견 고마움 촉매 성찰 딜레마 신의 의향 염원 궁금증 직시 오인 고뇌 호도 타의 고심 회고 웬일 판별 유추 자인 계략 재량 번복 몽환 터득 의아 징조 자성 강수 치중 간파 마음가짐 적중 어처구니 역사관 개연 진위 애원 가늠 갈구 경청 본의 엄두 마음씨 동일시 변인 착안 참회 가망 궁리 맹목 요점 간극 무서움 돌파구 추앙 투지 통찰 음미 용의 구명 고군분투 괴리 확증 선망 수긍 논점 유식 유의미 방도 단념 빈틈 어림 답습 당위 속셈 귀결 편협 승산 뇌리 신봉 혼미 승복 분간 청사진 모티프 숙고 장고 책략 방책 경외 시름 심사숙고 통달 숙의 자의식 관조 속마음 말뜻 무관심 무의미 경험적 추상화 타당성 특수성 특질 논법 논외 논제 논조 논지 단초 단순화 도덕관 선견 선입관 선호도 속단 심미안 심증 은연중 의중 이율배반 이점 이해득실 이해타산 인간관 인생관 인생철학 일가견 일장일단 자기기만 자문자답 잡념 재인식 재평가 재해석 재확인 저울질 저의 백일몽 백지상태 변별 복안 본위 사견 사고력 사념 사회의식 상념 정론 정신세계 정체성 주객 주안점 주요인 주원인 지향점 직업관 직업의식 착상 마인드맵 무계획 무의식 문제의식 물정 미래상 미의식 민족의식 반추 방증 암중모색 어림짐작 억측 역발상 예단 우선순위 원뜻 가독성 가름 갈무리 감개 감화 개략 개선책 개연성 객관화 견문 경계심 경황 계책 고견 곡해 골몰 광의 귀납 귀납법 귀착 금시초문 낌새 노림수 합리화''')
KO_EDU=words('''교육 공부 시험 수업 연습 작성 강의 과제 학습 점수 시범 숙제 상식 입문 퀴즈 정답 진도 단원 가르침 지문 수수께끼 풀이 습득 필기 참관 열람 암기 문항 각주 복습 독학 학식 채점 작문 토픽 판서 독해 예습 밑줄 별표 집대성 객관식 단어장 보기 받아쓰기 답안 답안지 답지 독후감 쓰기 읽기 오답 가로쓰기 강의록 과제물 체계화 총평 다독 단답식 단답형 대괄호 선다형 성취도 소단원 숙달 자습 백일장 자료 사전 도서 서적 수첩 문고 책자 백지 용지 교재 교과서 문제집 지침서 공책 번역기 학습지 필기구 자료집 책갈피 메모지 전자사전 원고지 겉표지 국어사전 필기도구 대사전 소사전 유인물 인명사전 자습서 장서 어휘집 옥편 겉봉 겉장 교양서 교정본 학습장''')
KO_ACADEMIC=words('''논리 결론 모음 요약 입증 개요 본문 범주 원문 문단 미학 자음 방법론 서두 주어 용법 정설 개론 음절 원론 원음 모더니즘 리얼리즘 원어 서론 로마자 가로획 표제어 품사 필요조건 논리학 논문집 논설문 서설 서술어 설명문 유성음 유의어 유창성 육하원칙 음가 음소 음운 의문사 의문형 이인칭 인용절 일반화 일인칭 자모 사실주의 마찰음 매너리즘 목가적 목적어 문화어 받침소리 어간 연역 연역법 용례 용언 운소 고전주의 귀납적 학문적 치읓 키읔 티읕 피읖 이응 비읍 리을''')
KO_DIRECT_EXTRA=words('''이야기 의미 기록 발표 내용 질문 설명 표현 주장 대화 평가 해석 대답 의견 발언 논의 칭찬 응답 조언 위로 농담 토론 답변 사설 설득 발음 연설 화제 해명 반박 서면 사연 해설 비유 예시 호칭 서술 교정 피드백 일화 명문 설문 말투 역설 통역 실화 격려 비평 의사소통 검색어 문체 글쓰기 부제 반론 풍자 논평 토의 낭독 화법 물음 문맥 열거 발췌 고어 단락 평론 어조 본론 의역 경험담 함축 낭송 독백 익살 구술 정독 존칭 듣기 말놀이 말하기 반대말 발표문 옛날이야기 옛이야기 감탄문 추신 퇴고 탈고 필담 필순 필체 서간문 서간체 서술문 속독 숙독 시적 인용문 입장문 존댓말 질의응답 뜻글자 뜻풀이 맺음말 머리글자 머리말 명령문 문어체 문필 민담 반어 반의어 암송 어투 언어생활 예화 고사성어 고유어 교열 구연 글짓기 형태소 호칭어 회의록 후일담 훈화''')
KO_BASICS=words('''글자 단어 낱말 문자 자음 모음 기역 니은 디귿 리을 미음 비읍 시옷 이응 지읒 치읓 키읔 티읕 피읖 히읗 받침 쌍받침 글쓰기 읽기 쓰기 듣기 말하기 대화 발표 질문 대답 생각 마음 이야기 동화 그림책 동화책 제목 물음표 느낌표 마침표 쉼표 따옴표 일기 편지 낭송 인사말 칭찬 그림 시인 작가''')
SOC_HISTORY=words('''역사 과거 현재 미래 옛날 오늘날 연표 연대 세기 연도 유물 유적 사료 문화재 문화유산 고조선 삼국 고구려 백제 신라 가야 발해 고려 조선 왕조 왕권 왕위 통일 삼국통일 통일신라 후삼국 불교 유교 성리학 사림 사대부 양반 상민 노비 과거제 서원 서당 향교 한옥 기와집 초가집 고인돌 청동기 구석기 신석기 빗살무늬 토기 청자 백자 금속활자 목판 인쇄술 훈민정음 한글 세종 실학 개화 개항 쇄국 척화 식민지 독립운동 독립 광복 해방 분단 민주화 산업화 군주 왕비 왕자 신하 궁궐 왕궁 궁전 성곽 성문 성벽 봉수 파발 연대기 연혁 문헌 고문서 고문헌 구한말 근대사 고대사 문화사 민족사 동양사 세계사 선사시대 근대 현대 중세 고대 선사 문명 농경 부족 국가 제국 혁명 시민혁명 산업혁명 제국주의 식민주의 민족주의 민족 냉전 세계대전 세계화 공산주의 자본주의 민주주의 공화국 공화제 입헌군주제 절대왕정 절대주의 전제군주 귀족 평민 농민 농노 신분 신분제 골품제 삼국유사 삼국사기 조선왕조실록 난중일기 거북선 판옥선 임진왜란 병자호란 의병 독립군 삼일운동 임시정부 저항 항쟁 의거 개혁 개화기 근대화 통상 조약 침략 의열단 신간회 갑신정변 갑오개혁 동학농민운동 대한제국 대한독립 대한제국 무덤 고분 능묘 비석 탑비 석탑 불상 사찰 절터 유적지 발굴 보존 복원 증언 고증 해석 사적 보물 국보 향토사 왕릉 영토 국경 만주 간도 대동법 균역법 호패 호적 환곡 전정 군정 환정 붕당 탕평책 실록 족보 개경 한양 도읍 천도 왕건 이성계 이순신 정조 영조 정약용''')
SOC_EXPLICIT=words('''정치 민주주의 선거 투표 행정 규정 정권 권력 복지 자치 의무 원칙 절차 집회 외교 법률 헌법 제정 공약 탄핵 세금 당선 국회 대통령 행정부 법원 지방자치 지방의회 지방정부 지방자치제 유권자 정당 국민 시민 주권 권리 인권 기본권 삼권분립 입법 사법 행정부 행정부 국무총리 법치주의 공청회 청문회 국정감사 국민투표 주민투표 경제 선택 생산 계약 거래 투자 교환 노동 제조 공급 고용 무역 소비 대출 이익 수출 수입 유통 분배 저축 절약 예금 부채 채무 기업 가계 근로자 기업가 수요 가격 비용 편익 기회비용 희소성 시장경제 물가 실업 환율 신용 자산 금융 자본 주식 채권 펀드 보험 연금 이자 이윤 수익 소득 임금 급여 부동산 인플레이션 디플레이션 경제성장 국내총생산 경제체제 공정무역 국제거래 자유무역 보호무역 물가상승 경기침체 경기변동 지형 지도 지리 지구본 위도 경도 적도 대륙 대양 반도 산지 산맥 하천 평야 분지 고원 해안 지구 지표 지표면 해류 기후 날씨 계절 강수 강수량 기온 기압 바람 습도 온도 태풍 홍수 가뭄 폭염 한파 지진 화산 해일 자연재해 기후변화 지구온난화 온난화 열대 온대 냉대 한대 건조기후 열대기후 온대기후 인구 도시 촌락 도시화 인구밀도 인구분포 고령화 저출산 세계화 문화 다문화 편견 차별 존중 의식주 풍습 세시풍속 교통 교통수단 교통로 통신 통신수단 정보 개인정보 환경 자원 지속가능성''')

KO_EASY=words("""사랑 감사 행복 기분 관심 느낌 걱정 희망 감정 진심 만족 재미 불안 감동 후회 믿음 긴장 공감 실망 안심 기쁨 슬픔 우정 애정 양심 두려움 어려움 욕심 즐거움 정성 호기심 자신감 창피 외로움 보람 미움 그리움 아쉬움 근심 괴로움 부끄러움 기대감 고마움 생각 마음 기억 경험 상상 이해 확인 계획 결정 목표 주의 예상 동의 고민 결심 오해 신뢰 약속 다짐 꿈속 배려 용기 친절 자세 집중 조심 정직 침착 성실 겸손 게으름 심술 부지런 책임 자랑 흥미 노력 예절 소감 존중 말투 표정 몸짓 목소리 글자 단어 낱말 문자 자음 모음 받침 쌍받침 글쓰기 읽기 쓰기 듣기 말하기 대화 발표 질문 대답 이야기 동화 그림책 동화책 제목 물음표 느낌표 마침표 쉼표 따옴표 일기 편지 낭송 인사말 칭찬 그림 시인 작가 순서 처음 끝말잇기 소리 내용 노래 동시 문장 책갈피 국어사전 사전 공부 수업 연습 과제 학습 숙제 퀴즈 정답 단원 풀이 공책 밑줄 글쓴이 이름 일화 옛이야기 옛날이야기 말놀이 글짓기 독후감 받아쓰기 독서 감상문 줄거리 사건 인물 장소 배경 주인공 모습 행동 이야기책 소설책 친구 우스갯말 우스갯소리 웃음 함박웃음 메모 기록 관찰 소문 큰소리 작은말 큰말 첫인사 끝인사 꾸중 거짓말 잔소리 반말 존댓말 높임말 고운말 바른말 격려 조언 위로 농담 수수께끼 인사 애칭 별명 답변 물음 설명 소개 응원""")
SOC_ADVANCED=words("""자본주의 사회주의 공산주의 제국주의 민족주의 식민주의 봉건주의 입헌군주제 전제군주 절대왕정 자유민주주의 민주주의 공화국 공화제 삼권분립 권력분립 법치주의 자유권 평등권 참정권 청구권 사회권 노동권 생존권 기본권 투표권 주권자 헌법 헌법재판소 헌법재판 헌장 조례 개헌 위헌 탄핵 국정감사 공청회 청문회 국민투표 주민투표 직접선거 간접선거 직선제 간선 비례대표 양원제 단원제 선거구 중선거구 소선거구 다수당 소수당 입후보자 지방자치 지방자치제 지방의회 지방정부 행정부 행정권 입법권 사법권 소급 부칙 본회의 가결 표결 의결 의석 분권 국채 소득세 소비세 누진세 과세 관세 조세 소득재분배 소득격차 국민소득 국내총생산 경제성장 생산성 생산재 소비재 원자재 기회비용 희소성 수요량 공급량 균형가격 시장가격 시장경제 독과점 독점 과점 공공재 공기업 공익 금융 금융권 신용도 실업률 물가상승 물가고 물가지수 인플레이션 인플레 디플레이션 금리 저금리 연이율 연리 요율 환율 외환 외화 외자 무역수지 경상수지 국제수지 무역흑자 무역적자 보호무역 자유무역 공정무역 보조금 재정 세출 세입 재정난 긴축 저개발 부유층 빈곤층 상한가 주가 증시 증권 채권 주식 배당 배당금 국채 원금 상환 채무자 채권자 담보 담보물 대출금 상장 상장사 자회사 중소기업 협동조합 민영화 국유화 세계화 국제화 국제기구 유엔 유네스코 자본 노동력 노동조합 불평등 사회계층 계층이동 도시화 산업화 정보화 고령화 저출산 인구구조 인구밀도 기후변화 온난화 지구온난화 등고선 등고 지도법 축척 위도 경도 지평선 수평선 대륙붕 대류 대기압 강수량 해수면 해류 퇴적층 침엽수림 활엽수림 열대우림 온대기후 열대기후 건조기후 냉대기후 한대기후 계절풍 편서풍 편동풍 빙하 빙산 삼각주 선상지 분수령 하구 사구 간척지 경작지 사막화 개발도상국 선진국 신생국 독립국 비동맹국""")
SOC_REJECT=words("""유세 사직 전사 압수 관련 개인 공식 유지 공동 공유 제외 소속 제한 달성 자격 파워 상호 명예 일치 허용 히트 각자 비상 상실 개별 변수 제약 이슈 지연 일환 익명 방침 유력 시립 누적 유발 트랩 메모리 정규 패턴 생성 저장 계산 오산 수렴 부착 돌입 상용 대박 적정 가산 미수 추이 호조 부잣집 싸구려 대인 타사 시중 한지 강하 내부 청산 내지 저지 강호 대서 파란 열풍 여파 산하 상수 정유 수선 갱지 관사 남녀노소 나발 영혼 괴물 신선 요괴 도깨비 선녀 관상 단조 단자 구비 수령 고도 수상 군수 분당 복권 비전 법칙 라이선스 감행 단행 강행 후속 방출 표방 보류 장악 촉구 촉진 획득 조성 대처 주최 저조 고시 금품 약정 발부 증서 가용 공무 실리 민정 후퇴 확립 지침 과찬 독설 극언 염문 내통 성토 만장 대시 고주파 로그아웃 클라우드 디스크 폴더 브라우저 라이브 디스플레이 공테이프 디스켓 디브이디 시디 언어적 선언적 문법적 반어적 가공적 희극적 문학적""")

def build(args):
 src=Path(args.sources);pool=json.load(open(ROOT/'artifacts/lexicon-general/krdict-candidates.json'));pool=[r for r in pool if r['pos']=='명사' and r['a'] not in EXCLUDE|words('정조 어안') and not r['a'].endswith('적')]
 choices=json.load(open(ROOT/'scripts/lexicon/humanities-sense-overrides.json'))
 standards={k:json.load(open(src/(k+'-full-standards.json'))) for k in ['korean','social']}
 course=json.load(open(src/'ebs/courses.json'));semwords={}
 for c in course:
  c['exactWords']=sorted({w.strip() for line in c['keywords'] for w in line.split(',') if re.fullmatch('[가-힣]{2,5}',w.strip())})
  for w in c['exactWords']:semwords.setdefault((c['subject'],w),[]).append(c)
 ko=[];so=[];seen={'국어':set(),'사회':set()};groups=collections.Counter()
 def select(subject,tag,entries,quota):
  out=ko if subject=='국어' else so
  chosen=sorted(entries,key=lambda r:(-r['frequency'],r['a']))
  for r in chosen:
   if groups[(subject,tag)]>=quota:break
   if r['a'] in seen[subject] or (subject=='사회' and r['a'] in SOC_REJECT):continue
   if not re.fullmatch('[가-힣]{2,5}',r['a']) or r['a'] in r['q']:continue
   if re.search('비속|낮잡|놀림|욕하는|성적 쾌감|성관계|생식|성욕|음란|남녀가 관계|장애인.*낮',r['q']):continue
   r=dict(r,**choices.get(subject,{}).get(r['a'],{}))
   if r['a'] in r['q']:raise ValueError(('answer in selected sense',subject,r['a']))
   seen[subject].add(r['a']);out.append(dict(r,tag=tag));groups[(subject,tag)]+=1
 def cat(c):return [r for r in pool if r['semantic']==c]
 select('국어','초급독해',[r for r in pool if r['a'] in KO_EASY],200)
 select('국어','문법',cat('사회 생활 > 말'),250)
 select('국어','문학',cat('문화 > 문학'),125)
 select('국어','언어활동',cat('사회 생활 > 언어 행위'),340)
 select('국어','매체',[r for r in cat('사회 생활 > 매체') if r['a'] not in SOC_REJECT],85)
 select('국어','독해사고',[r for r in pool if r['a'] in KO_COG],160)
 select('국어','국어학습',[r for r in pool if r['a'] in KO_EDU],85)
 select('국어','학문개념',[r for r in pool if r['a'] in KO_ACADEMIC],100)
 # Fixed lexical groups allow review of every accepted word without generating
 # combinations. Quotas spread social studies across geography/civics/economics.
 select('사회','심화개념',[r for r in pool if r['a'] in SOC_ADVANCED],200)
 select('사회','역사',[r for r in pool if r['a'] in SOC_HISTORY],120)
 for tag,c,n in [
 ('지형','자연 > 지형',120),('기후','자연 > 기상 및 기후',55),('자원','자연 > 자원',25),('지역','개념 > 지역',35),
 ('정치','정치와 행정 > 정치 및 행정 행위',100),('정치주체','정치와 행정 > 정치 및 행정 주체',60),('공공기관','정치와 행정 > 공공 기관',40),('법','정치와 행정 > 사법 및 치안 행위',55),
 ('경제활동','경제 생활 > 경제 행위',125),('경제수단','경제 생활 > 경제 수단',90),('경제상태','경제 생활 > 경제 상태',60),('경제주체','경제 생활 > 경제 행위 주체',40),('경제장소','경제 생활 > 경제 행위 장소',25),
 ('전통문화','문화 > 전통 문화',65),('교통','사회 생활 > 교통 수단',35),('통신','사회 생활 > 통신 행위',25),('사회문화','사회 생활 > 사회 생활 상태',30)]:select('사회',tag,cat(c),n)
 # Include exact elementary course keywords even when a category quota is full.
 for subject,out in [('국어',ko),('사회',so)]:
  select(subject,'학기키워드',[r for r in pool if (subject,r['a']) in semwords and (subject=='사회' or r['a'] in KO_COG|KO_EDU|KO_ACADEMIC|KO_DIRECT_EXTRA|KO_BASICS or r['semantic'] in ['문화 > 문학','사회 생활 > 말','사회 생활 > 매체','사회 생활 > 언어 행위'])],120)
 def enrich(r,subject):
  a=r['a'];tag=r['tag'];freq=r['frequency'];is_ko=subject=='국어';std=standards['korean' if is_ko else 'social'];
  # Frequency supports only an editorial difficulty choice; never presented as
  # a Ministry-prescribed grade placement.
  level='med' if freq>=4 else 'hard' if freq>=3.2 else 'challenge';grade={'med':'초3-6','hard':'중','challenge':'고'}[level]
  if is_ko and a in KO_EASY:level='easy';grade='초1-2'
  if not is_ko and freq>=4.5:level='easy';grade='초3-6'
  if not is_ko and a in SOC_ADVANCED:level='challenge';grade='고'
  direct=False
  if is_ko:
   if a in words('받침 쌍받침 문장 글자 문자 자음 모음 기역 니은 디귿 리을 비읍 시옷 이응 지읒 치읓 키읔 티읕 피읖 히읗'):
    domain='문법';direct=True;code='2국04-03' if a=='문장' else '2국04-02' if a in words('받침 쌍받침') else '2국04-01'
   elif a in words('줄거리 인물 주인공 배경 동시 이야기 동화 그림책 동화책 작가 시인 감상문'):
    domain='문학';direct=True;code='2국05-02' if level=='easy' else '4국05-01'
   elif tag=='문법' or a in words('모음 자음 주어 음절 표제어 품사 서술어 유성음 유의어 음가 음소 음운 의문사 의문형 이인칭 인용절 일인칭 자모 마찰음 목적어 받침소리 어간 용언 운소 치읓 키읔 티읕 피읖 이응 비읍 리을'):
    domain='문법';direct=True
    code='2국04-01' if a in words('자음 모음 기역 니은 디귿 리을 비읍 시옷 이응 지읒 치읓 키읔 티읕 피읖 히읗 쌍기역 쌍디귿 쌍비읍 쌍지읒') else '4국04-02' if level=='med' else '9국04-03' if '품사' in r['q'] or a in words('품사 대명사 부사 형용사 체언 용언 관형사 감탄사 수식언 독립언') else '9국04-07'
    if a in words('합성어 파생어 접두사 접미사 접사 어근 단일어 복합어 어간'):code='9국04-02'
    if a in words('주어 서술어 목적어 보어 독립어 부사어 관형어 문형 구문 문장 명사절 부사절 관형절 서술격 인용절 어순'):code='9국04-04'
    if a in words('높임 높임말 높임법 존대어 해체 하게체 하오체 합쇼체 해라체 해요체 격식체 비격식체 아주낮춤 아주높임 두루낮춤 두루높임'):code='4국04-04'
    if a in words('표준어 표준말 방언 사투리 서울말'):code='6국04-02'
    if a in words('속담 관용구 관용어 사자성어 고사성어 고유어 한자어 외래어 토박이말 순우리말'):code='6국04-03'
    if a in words('음가 음소 음운 유성음 마찰음 받침소리 어두 초성 종성 끝소리 첫소리 단음 장음 장모음 홀소리 닿소리 성조 파열음 예사소리 된소리 격음 경음'):code='9국04-01'
    if a in words('비음화 구개음화 경음화 거센소리 파열음 된소리 격음 경음 예사소리 유성음 음운 음소 음가 마찰음'):code='10공국1-04-02';level='challenge';grade='고'
    if a in words('표기법 정서법 철자법 맞춤법 띄어쓰기'):code='9국04-06'
    if a in words('물음표 쉼표 느낌표 마침표 따옴표 큰따옴표 작은따옴표 온점 구두점 가운뎃점 줄임표 물결표 괄호 꺾쇠표 소괄호 중괄호'):code='2국04-03'
    if a in words('제목 핵심어 머리글 첫머리'):domain='읽기';code='4국02-02'
    if a in words('공언 구설수 유언비어 말꼬투리 돌림자 아주버니 밤말 올림말 요샛말 대문자 소문자 다국어 외국어 알파벳'):direct=False;domain='언어생활 지원';code='9국04-07'
   elif tag=='문학':
    domain='문학';direct=a not in words('출간 표지 전권 통권 전집 총서 출세작 전작 베스트셀러 원전 원고 출판물 편저 선집 하권 저서 저작물 유고 전서 고서적 문학상 신춘문예 문예지 문학적')
    code='2국05-02' if level=='easy' else '4국05-01' if level=='med' else '9국05-01' if a in words('은유 운율 율격 시어 수사법 해학 의인화 자유시 정형시 산문시 운문 산문 서사시') else '10공국1-05-02' if grade=='고' else '9국05-05'
   elif tag=='매체':domain='매체';code='4국06-01' if level=='med' else '6국06-02' if level=='hard' else '10공국1-06-01';direct=a in words('매체 미디어 뉴스 신문 기사문 칼럼 포스터 이모티콘 멀티미디어 영상물 방송 광고지 오보 언론')
   elif tag=='학문개념':domain='읽기·쓰기 개념';code='6국02-01';direct=True
   elif tag=='언어활동' or a in KO_DIRECT_EXTRA:
    domain='듣기·말하기·쓰기';direct=a in KO_DIRECT_EXTRA
    code='2국01-03' if level=='easy' else '4국01-04' if level=='med' else '9국01-01'
    if a in words('토론 반론 반박 논제 논점 논증 논거 주장 설득 궤변 논리 논평'):code='6국01-07' if level=='med' else '10공국1-01-02'
    if a in words('글쓰기 퇴고 탈고 교열 교정 필순 서간문 서간체 글짓기 필체 원고지'):code='6국04-06'
   else:domain='읽기·독해 지원 어휘';code='2국02-04' if level=='easy' else '4국02-02' if level=='med' else '9국02-03' if grade=='중' else '10공국1-02-01'
   if tag=='언어활동' and re.search('글|문자|글씨|인쇄',r['q']) and not re.search('말|대화|소리',r['q']):domain='쓰기·글말';code='4국03-01' if level in ['easy','med'] else '6국04-06'
   if a in words('명령문 감탄문 부정문 평서문 의문문'):domain='문법';code='9국04-04';direct=True
   if a in words('문맥 함축'):domain='읽기';code='9국02-03'
   if a in words('독백 서술자 화자'):domain='문학';code='9국05-04'
   if a in words('낭송 낭독 암송'):domain='문학·낭송';code='2국05-01'
   if a in words('단락 문단'):domain='읽기·쓰기';code='4국03-01'
  else:
   direct=a in SOC_EXPLICIT|SOC_HISTORY|SOC_ADVANCED
   if tag=='심화개념':
    if r['semantic'].startswith('경제'):domain='일반사회·경제';code='10통사2-03-03' if a in words('금리 저금리 연이율 연리 신용도 금융 금융권 환율 원금 증시 증권 채권 주식 배당금 외환 외화') else '10통사2-03-02'
    elif r['semantic'].startswith('자연') or a in words('위도 경도 등고선 축척 지평선 수평선 기후변화 온난화 지구온난화 사막화'):domain='지리·환경';code='10통사1-03-01'
    elif a in words('인구구조 인구밀도 고령화 저출산'):domain='일반사회·인구';code='10통사2-05-01'
    elif a in words('자본주의 사회주의 공산주의 제국주의 민족주의 식민주의 봉건주의'):domain='역사·정치경제사';code='10통사2-03-01'
    else:domain='일반사회·정치·권리';code='10통사2-01-02'
   elif tag in ['지형','지역']:domain='지리·공간';code='6사01-01' if level in ['easy','med'] else '9사(지리)01-01' if grade=='중' else '10통사1-03-01'
   elif tag=='기후':domain='지리·기후';code='6사02-01' if level in ['easy','med'] else '9사(지리)01-01' if grade=='중' else '10통사2-05-02'
   elif tag=='자원':domain='지리·자원';code='6사12-02' if level in ['easy','med'] else '9사(지리)12-02' if grade=='중' else '10통사2-05-02'
   elif tag=='역사':
    domain='역사';code='4사02-02' if level in ['easy','med'] else '9역01-02' if grade=='중' else '10한사1-01-01'
    if re.search('고조선|고구려|백제|신라|가야|삼국',a+' '+r['q']):code='6사04-02'
    if re.search('고려',a+' '+r['q']):code='6사04-03'
    if re.search('조선',a+' '+r['q']):code='6사05-01'
    if a in words('실학 개화 개항 개화기 구한말'):code='6사05-02'
    if a in words('독립 광복 식민지 독립운동'):code='6사06-01'
    if a in words('분단 통일 냉전'):code='6사07-01'
   elif tag in ['정치','정치주체','공공기관']:domain='일반사회·정치';code='6사08-02' if level in ['easy','med'] else '9사(일사)04-02' if grade=='중' else '10통사2-01-02'
   elif tag=='법':
    domain='일반사회·법·인권';code='6사03-01' if level in ['easy','med'] else '9사(일사)05-01' if grade=='중' else '10통사2-01-02'
    if re.search('전쟁|전투|군대|군사|무기',r['q']):domain='국제사회·분쟁 지원';code='9사(일사)11-02';level='hard';grade='중'
   elif tag.startswith('경제'):domain='일반사회·경제';code='6사11-01' if level in ['easy','med'] else '9사(일사)08-02' if grade=='중' else '10통사2-03-02'
   elif tag=='전통문화':domain='역사·생활문화';code='4사04-01' if level in ['easy','med'] else '9사(일사)02-01' if grade=='중' else '10통사1-04-01'
   elif tag in ['교통','통신']:domain='지리·교통·통신';code='4사04-02' if tag=='교통' else '4사04-03'
   else:domain='일반사회·사회문화';code='4사03-01' if level in ['easy','med'] else '9사(일사)12-01' if grade=='중' else '10통사1-04-03'
  cands=semwords.get((subject,a),[]);sems=sorted({c['semester'] for c in cands});semester_basis='cross-semester'
  extra={}
  if len(sems)==1:
   semester_basis='textbook-unit';level='med';grade='초3-6';extra={'semesterEvidence':{'title':f'EBS 2022개정 만점왕 {subject} 3-{sems[0]} 강의 키워드','url':cands[0]['url'],'keyword':a,'grade':3,'scope':'이 강좌의 학기 편성에 근거한 분류이며 다른 학년·출판사의 고정 학기 배정은 아님'}}
   if is_ko:
    if a in words('낱말 분류 형태 국어사전 점자'):code='4국04-02'
    elif a in words('문단 기록 메모 자료 출처'):code='4국02-02' if a!='출처' else '4국02-05'
    elif a in words('재미 감동 감상 작품 장면 이야기 경험'):code='4국05-01'
    elif a in words('의견 기사문'):code='4국02-04'
    elif a in words('그림 영상 드라마'):code='4국06-02'
    elif a in words('예절 말투 대화 발표 설명 조언'):code='4국01-04'
    elif a in words('읽기 듣기 글쓰기'):code='4국02-01' if a=='읽기' else '4국01-01' if a=='듣기' else '4국03-01'
   if not is_ko:
    if sems==[1]:code='4사02-02' if a in words('요강 호롱 나막신 맷돌 신문 건축물 보존 복원 증거 서당 기와집 문헌 증언 유래 기록') else '4사02-01' if a in words('연표 연대 연도 세기 과거 현재 미래 옛날 오늘날 시간 역사 달력') else '4사01-02'
    else:code='4사04-01' if a in words('풍습 세시풍속 돌잡이 수목장 한식 단오 삼복 중양절 풍년 햇곡식 차전놀이 화전놀이 동지 결혼식 장례식 공기놀이 강강술래 제기차기 설날 추석 정월대보름') else '4사04-02' if a in words('교통 교통수단 증기 항공 해양 육상 교통로 여객선 화물선 생태통로') else '4사04-03' if a in words('통신 통신수단 파발 서찰 봉수 홀로그램 개인정보 원격 의존') else '4사03-01'
  else:sems=[1,2]
  if subject=='사회' and a=='요강':code='4사02-02'
  if subject=='사회' and a in words('문화 다문화 편견 차별 이주민 의식주 존중 반려동물 가구'):code='4사03-02'
  if code not in std:raise ValueError(('missing real standard',subject,a,code))
  return {'id':('ko-subject-' if is_ko else 'social-')+str(r['id'])+'-'+str(r['sense']), 'a':a,'q':r['q'],'level':level,'gradeBand':grade,'semesters':sems,'subject':subject,'curriculum':{'version':'2022','domain':domain,'standardCodes':[code],'evidenceUrl':MOE,'alignment':'direct' if direct else 'supporting','semesterBasis':semester_basis,**extra},'source':{'title':'국립국어원 한국어기초사전','url':'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo='+str(r['id']),'license':LIC},'review':{'meaning':'source-checked','curriculum':'reviewed','difficulty':'editorial'}}
 outputs={};upper_changes={}
 for name,subject,raw in [('korean-subject','국어',ko),('social','사회',so)]:
  # Prioritise elementary semester-evidenced entries before imposing total cap.
  raw=sorted(raw,key=lambda r:((subject,r['a']) not in semwords, r['tag'] not in ['초급독해','심화개념'], -r['frequency'],r['a']))[:1100]
  if len(raw)<1100:raise ValueError((subject,'too few',len(raw),groups))
  records=[enrich(r,subject) for r in raw]
  review_spec=importlib.util.spec_from_file_location('humanities_upper',ROOT/'scripts/lexicon/classify-humanities-upper.py');review=importlib.util.module_from_spec(review_spec);review_spec.loader.exec_module(review);review.add_core(records,subject);upper_changes[subject]=review.classify(records,subject,standards['korean' if subject=='국어' else 'social']);outputs[name]=records
  dest=ROOT/'public/tentencross/lexicon'/f'{name}.json';dest.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
  (src/(name+'-selection.json')).write_text(json.dumps(raw,ensure_ascii=False,indent=2)+'\n')
  (src/(name+'-review.tsv')).write_text('answer\tgroup\tdefinition\n'+'\n'.join(r['a']+'\t'+r['tag']+'\t'+r['q'] for r in raw)+'\n')
 used={k:{} for k in ['국어','사회']}
 for name,recs in outputs.items():
  subject=recs[0]['subject'];st=standards['korean' if subject=='국어' else 'social']
  for r in recs:
   for code in r['curriculum']['standardCodes']:used[subject][code]=st[code]
 summary={name:{'count':len(recs),'unique':len({r['a'] for r in recs}),'alignment':dict(collections.Counter(r['curriculum']['alignment'] for r in recs)),'difficulty':dict(collections.Counter(r['level'] for r in recs)),'gradeBand':dict(collections.Counter(r['gradeBand'] for r in recs)),'semester':dict(collections.Counter(','.join(map(str,r['semesters'])) for r in recs))} for name,recs in outputs.items()}
 prov={'version':'2022','generated':'2026-12-09','senseOverrides':{subject:len(items) for subject,items in choices.items()},'subjects':summary,'sources':[{'title':'교육부 고시 제2022-33호 별책5 국어과·별책7 사회과 교육과정','url':MOE,'originalFiles':['[별책5] 국어과 교육과정.hwp','[별책7] 사회과 교육과정.hwp'],'analysis':'Kordoc parse_document plus full parse_pages: Korean 1–222 pages (250386 characters); Social studies full section response (315771 characters). Original HWP retained; every used standard code checked against the full extracted text.'},{'title':'국립국어원 한국어기초사전 전체 JSON 2026-11','url':'https://krdict.korean.go.kr/download/downloadPopup','license':LIC,'licenseUrl':'https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo','changes':'Selected 2–5 Hangul headwords and one non-revealing original definition per answer, trimming outer whitespace; added subject, curricular links, editorial difficulty and semester metadata; examples/media excluded.'}], 'licensing':{'dictionaryDefinitions':'CC BY-SA 2.0 KR; attribution and same-license redistribution required','licenseUrl':'https://creativecommons.org/licenses/by-sa/2.0/kr/','attribution':'국립국어원 한국어기초사전; TenTen Cross selection and educational metadata by parcyun studio','curriculumText':'Official source used to identify standards, not represented as an approval of this game or its difficulty assignments'},'selectionPolicy':{'direct':'Explicit language/literary concept or manually listed social-studies concept; the cited achievement standard provides its instructional context. This does not assert that all words appear verbatim in that standard.','supporting':'Reading/comprehension/learning activity or social-studies context extension vocabulary. These are not asserted to be mandated textbook vocabulary.','difficulty':'Editorial school difficulty using concept complexity and general frequency, not the dictionary foreign-learner level and not a Ministry grade list.','semester':'Only exact EBS 2022-revised Grade3 course keyword matches exclusive to one semester receive a single semester. Terms in both semesters or lacking semester-specific evidence remain cross-semester. EBS year/grade/publisher scope is explicit; no official national semester prescription is inferred.','socialStart':'Social studies is a distinct subject from Grade3; easy social entries retain gradeBand 초3-6.','homographs':'Subject-specific sense overrides protect semantic context (e.g. Korean 고려=consideration versus Social 고려=Goryeo, 가구=household, 한식=seasonal festival). Source ID+headword+sense is checked against the original word entries, excluding idioms that reuse IDs.','generation':'Source headwords only; no numerical suffixes, invented terms, prefix combinations or answer-containing clues.'},'semesterSources':[{k:c[k] for k in ['subject','semester','id','url','exactWords']} for c in course],'usedStandards':used}
 prov['upperElementaryReview']={'date':'2026-12-09','changes':upper_changes,'classificationRules':'scripts/lexicon/humanities-upper-elementary.json','addedRecords':{subject:[{'a':r['a'],'level':r['level'],'code':r['curriculum']['standardCodes'][0],'source':r['source']['url']} for r in json.load(open(ROOT/'scripts/lexicon/humanities-upper-additions.json'))[subject]] for subject in ['국어','사회']},'schoolDifficulty':'Editorial recommendation in the actual cited curriculum context; no lower-grade filler promoted and no per-difficulty 144-word minimum imposed.'}
 prov['sources'].append({'title':'국립국어원 표준국어대사전','url':'https://kdict.korean.go.kr/','license':'CC BY-SA 2.0 KR','licenseUrl':'https://kdict.korean.go.kr/info/copyright','changes':'Officially attested core terms; closed spelling permitted by dictionary ^ notation; original definitions retained in source metadata when excerpts/adaptations are used.'})
 (ROOT/'public/tentencross/lexicon/curriculum-humanities/provenance-humanities.json').write_text(json.dumps(prov,ensure_ascii=False,indent=2)+'\n');(src/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False,indent=2));print('groups',dict((str(k),v) for k,v in groups.items()))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--sources',default=str(DEFAULT_SOURCE));build(p.parse_args())
