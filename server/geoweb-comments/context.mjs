const reviewMessage='이 글의 주제와 관련된 질문이나 생각을 적어 주세요.';
const unrelatedPatterns=[
 /(?:친구|구독|팔로우|좋아요)\s*(?:추가|눌러|해\s*줘|구함)|(?:친추|맞팔|구독자\s*모집)/u,
 /(?:로블록스|마인크래프트|발로란트|브롤스타즈|게임\s*(?:공략|아이템|쿠폰)|(?:축구|야구)\s*(?:경기|선수|팀)|(?:점심|저녁)\s*메뉴|떡볶이|치킨\s*먹)/u
];
const rejectionRules=[
 ['다른 사람을 비하하거나 공격하는 표현을 빼고 다시 작성해 주세요.',
  /깝치지\s*마|못생겼|못생김|무식하(?:네|다|구나)|한심하(?:네|다|구나)|저능아|역겹(?:다|네)|인간\s*쓰레기|참교육\s*(?:시켜|당해)|(?:저|그)\s*(?:놈|새끼)들?/u],
 ['개인을 알아볼 수 있는 이름이나 신상 정보를 빼고 작성해 주세요.',
  /(?:실명|본명|이름)\s*(?:은|이|[:：])\s*(?:[가-힣]{2,4}|[a-z]+\s+[a-z]+)(?=$|[^가-힣a-z])|(?:[가-힣]{2,12}(?:초등학교|중학교|고등학교)|\d{2,4}\s*년생).{0,18}(?:[가-힣]{2,4}(?:이야|입니다|라고)|\d{1,2}\s*(?:학년|반))|(?:^|\s)[김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허남심노하곽성차주우구민진엄채원천방공현문][가-힣]{2}(?:\s*(?:학생|친구|잘생겼|못생겼|무식하)|\s*님\s*(?:이라고|입니다))/u],
 ['홍보나 모집 문구를 빼고 기사에 대한 생각을 적어 주세요.',
  /홍보\s*(?:합니다|해요)|할인\s*코드|추천인\s*(?:코드|입력)|(?:채널|계정)\s*(?:구독|팔로우)\s*(?:해|부탁)|카톡\s*(?:아이디|오픈채팅)|(?:구매|판매|광고)\s*(?:문의|링크|원하시는\s*분)|(?:무료\s*나눔|공동구매)\s*(?:링크|합니다)/u],
 ['도발이나 장난 대신 기사에 대한 질문이나 생각을 적어 주세요.',
  /^(?:어쩔\s*티비|저쩔\s*티비|응\s*아니야|약\s*오르지|관심\s*줘|낚였지|화났쥬|노답|개노답|최악|망해라|하하(?:하)*|히히(?:히)*|낄낄(?:낄)*|야르(?:렁)*|사골국)(?:[\p{P}\p{S}\sᄀ-ᇿㄱ-ㅣ]*)$|(?:^|\s)(?:발끈했쥬|긁혔쥬|화나면\s*댓글|반박시\s*니말이\s*맞음)(?:$|[\s\p{P}])/u]
];
const generalWords=new Set(['생각','문제','방법','우리','함께','사람','정말','좋겠','어떻','무엇','이것','기사','보면','읽었']);
const normalize=value=>String(value??'').normalize('NFKC').replace(/\p{Cf}/gu,'').trim().toLowerCase();
const words=value=>normalize(value).match(/[가-힣]{2,}|[a-z]{3,}/gu)||[];

export function validateIssueContext(value,article){
 const text=normalize(value);
 if(!text)return '';
 const rejection=rejectionRules.find(([,pattern])=>pattern.test(text));
 if(rejection)return rejection[0];
 if(/^[ㄱ-ㅎㅏ-ㅣᄀ-ᇿ\p{P}\p{S}\p{N}\s]+$/u.test(text))return reviewMessage;
 if(!unrelatedPatterns.some(pattern=>pattern.test(text)))return '';
 const references=[article?.country,article?.title,article?.summary].flatMap(words);
 const input=words(text);
 const sharesTopic=references.some(word=>{
  const stem=word.slice(0,/^[가-힣]+$/u.test(word)?2:word.length);
  return !generalWords.has(stem)&&input.some(term=>term.startsWith(stem));
 });
 return sharesTopic?'':reviewMessage;
}
