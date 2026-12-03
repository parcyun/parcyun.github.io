# 지구촌 문제 댓글

2026-12-03: 댓글은 Cloud Run `geoweb-comments` API와 Firestore에 저장한다. `/geoweb-comments.json`의 apiBase를 읽는다. 기존 대항전 서버와 분리한다.

- 작성: Firebase가 검증한 Google 또는 익명 로그인 토큰이 필요하다. 브라우저 프로필은 작성 당시 별명·WebP 사진·학교를 댓글에 복사한다. 별도 서버 프로필을 만들거나 과거 댓글을 연동해 변경하지 않는다.
- Google 정보는 검증된 UID의 서버 프로필에서 가져온다. 요청 본문의 이름을 신뢰하지 않는다.
- 읽기·좋아요: 계정 없이 가능하다. 좋아요는 브라우저에 무작위 방문 토큰을 보관하고 서버에는 해시를 저장한다. 같은 토큰의 반복 요청은 중복 집계하지 않는다. 저장소 삭제나 다른 기기를 통한 반복 투표까지 막는 계정 인증은 적용하지 않는다.
- 정렬: 좋아요 많은 순(동률은 최신순), 최신순. 25개씩 읽고 15초마다 첫 페이지를 갱신한다.
- 필터: 서버와 클라이언트가 같은 표현 검사를 사용한다. 욕설의 공백·기호·반복 문자 변형, 위협 표현, 링크·HTML·연락처 형태를 차단한다. 모든 부적절한 문맥을 판별하는 AI 필터는 아니다.
- 제한: 300자, 계정당 10초 작성 간격, 같은 내용 2분 중복 방지, 방문 토큰당 분당 좋아요 변경 30회. 학교 공용망을 고려해 읽기는 IP 제한에서 제외하며 POST는 IP당 분당 600회다.
- 저장: `geowebIssueComments/{issue}/items/{id}`, 하위 `likes`, `geowebIssueVisitors`, `geowebIssuePostingLimits`. 브라우저의 직접 Firestore 쓰기는 허용하지 않는다. 공개 응답에는 토큰·UID·해시를 넣지 않는다.
- 공개되는 정보는 입력창 아래와 개인정보 안내에 표시한다. 사용자 삭제 요청은 운영자에게 연락하도록 안내한다.

배포: `gcloud run deploy geoweb-comments --project parcyun --region asia-northeast3 --source server/geoweb-comments --service-account spell-battle@parcyun.iam.gserviceaccount.com --allow-unauthenticated --min-instances 0 --max-instances 2 --memory 512Mi --cpu 1 --concurrency 40 --timeout 30 --quiet`

검증: `node --test test/geo-comment-server.test.mjs test/geo-comment-identity.test.mjs test/geo-issue-comments.test.mjs` → 공통 필터·신원·정렬·토큰 동시 발급. `node scripts/verify-world-issue-comments-api.mjs` → 실제 서버 저장·차단·비로그인 좋아요·직접 쓰기 거부. `node scripts/verify-world-issue-comments-ui.mjs` → 별도 작성자/방문자 브라우저 PC·모바일. 검수 스크립트는 생성한 댓글·좋아요·익명 인증 계정만 정리한다. Google 서버 신원 분기는 단위 테스트로 확인했으며 실제 Google OAuth 재로그인은 별도 미검증이다.

상세 카드: PC 상단 76px, 모바일 상단 112px부터 시작한다. 공용 푸터의 실측 CSS 변수 위에서 끝나고 본문만 내부 스크롤한다. 1440×900·390×844·320×568의 메뉴·푸터 비겹침 검사는 `scripts/verify-world-issues.mjs`에 포함한다.

본문 100개와 도표 500개의 쉬운 말 편집 근거·분량·원출처 보존 결과는 `docs/research/2026-12-03-geoweb-issues-editing.json`에 기록한다. 원래 수치와 기준일·출처는 보존했다.

## 2026-12-03 방문자 카운터·사진 후속 점검

- 카드 하단 계산에 공용 방문자 카운터의 실측 높이 `--ps-visits-h`와 12px 간격을 포함했다. 모바일은 기존 종료 버튼 공간과 비교해 더 큰 여백을 사용한다. 카운터는 그대로 표시한다.
- 로컬에서 48px 높이의 카운터를 재현해 1440×900·1024×600·390×844·320×568 비겹침을 확인했다. 실제 운영 카운터는 배포 후 별도로 확인한다.
- 사진 전수 재점검 진행 중: 총 100개 기사·500개 슬롯(원본 422개). 기존의 ‘타국 비교 자료 허용’ 기준을 폐기하고 해당 국가·기사 주제의 실제 현장 사진을 확인한다. 다른 국가·기관 본부·일반 관광 풍경·직접 관련 없는 인물 사진은 교체 대상으로 분류한다. 기사 본문·도표는 변경하지 않는다.
- 작업 근거와 원본 보존: `verification/geo-world-issues/photo-review-20261203/`. 500개 슬롯의 판단·대체 사진 원출처·라이선스·눈으로 확인한 결과가 갖춰져야 사진 점검 완료로 판단한다. 현재 미완료이며 다음 작업은 전체 사진 분류와 부적합 사진 원출처 조사다.
