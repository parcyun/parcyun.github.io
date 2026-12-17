const reviewMessage='이 글의 주제와 관련된 질문이나 생각을 적어 주세요.';
const unrelatedPatterns=[
 /(?:친구|구독|팔로우|좋아요)\s*(?:추가|눌러|해\s*줘|구함)|(?:친추|맞팔|구독자\s*모집)/u,
 /(?:로블록스|마인크래프트|발로란트|브롤스타즈|게임\s*(?:공략|아이템|쿠폰)|(?:축구|야구)\s*(?:경기|선수|팀)|(?:점심|저녁)\s*메뉴|떡볶이|치킨\s*먹)/u
];
const generalWords=new Set(['생각','문제','방법','우리','함께','사람','정말','좋겠','어떻','무엇','이것','기사','보면','읽었']);
const normalize=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const words=value=>normalize(value).match(/[가-힣]{2,}|[a-z]{3,}/gu)||[];

export function validateIssueContext(value,article){
 const text=normalize(value);
 if(!text||!article)return '';
 if(/^[ㄱ-ㅎㅏ-ㅣᄀ-ᇿ\p{P}\p{S}\p{N}\s]+$/u.test(text))return reviewMessage;
 if(!unrelatedPatterns.some(pattern=>pattern.test(text)))return '';
 const references=[article.country,article.title,article.summary].flatMap(words);
 const input=words(text);
 const sharesTopic=references.some(word=>{
  const stem=word.slice(0,/^[가-힣]+$/u.test(word)?2:word.length);
  return !generalWords.has(stem)&&input.some(term=>term.startsWith(stem));
 });
 return sharesTopic?'':reviewMessage;
}
