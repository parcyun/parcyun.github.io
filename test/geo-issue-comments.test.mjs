import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateIssueComment} from '../src/components/geoIssueComments.js';
test('rejects disguised insults, links, HTML and personal contact data',()=>{
  for(const text of ['씨발','씨. 발','ㅅ ㅂ','병\u200b신','ＦＵＣＫ','너 죽어','꺼져','http : //spam.com','https://spam.com','010-1234-5678','0 1 0 1 2 3 4 5 6 7 8','<img src=x>','name@example.com'])assert.ok(validateIssueComment(text),text);
});
test('allows respectful Korean comments without blocking the word 시발점',()=>{
  for(const text of ['우리가 함께 물을 아껴 써요.','문제 해결의 시발점을 알아봐요.','물고기가 죽어 가고 있어요.','불이 꺼져요.'])assert.equal(validateIssueComment(text),'',text);
});
test('requires text and caps the length',()=>{
  assert.ok(validateIssueComment('  '));assert.ok(validateIssueComment('가'.repeat(301)));assert.equal(validateIssueComment('가'.repeat(300)),'');
});

test('context check rejects clear digressions and keeps article connections and short reactions',async()=>{
 const {validateIssueContext}=await import('../server/geoweb-comments/context.mjs');
 const article={country:'수단',title:'긴급 지원 물품이 닿는 길도 함께 지켜야 해요',summary:'식량과 물을 안전하게 전달하려면 창고와 차량이 필요해요.'};
 for(const text of ['ㅋㅋㅋㅋ','로블록스 같이 할 사람?','오늘 저녁 메뉴 뭐야?','좋아요 눌러줘!'])assert.ok(validateIssueContext(text,article),text);
 for(const text of ['식량을 어떻게 보내나요?','마음이 아파요.','마인크래프트처럼 창고를 여러 곳에 만들면 어떨까요?'])assert.equal(validateIssueContext(text,article),'',text);
 const sport={country:'호주',title:'축구 경기에서 장애인 접근성을 높여요',summary:'경기장에 휠체어 관람석을 만들어요.'};
 assert.equal(validateIssueContext('축구 경기에도 휠체어 관람석이 더 필요해요.',sport),'');
});

test('strict context rules catch attacks, personal details, advertising and bait',async()=>{
 const {validateIssueContext}=await import('../server/geoweb-comments/context.mjs');
 const article={title:'의료 시설 보호',summary:'병원에서 의료 지원을 이어 가요.'};
 for(const text of [
  '병원 얘기 그만하고 깝치지 마','이름은 김예시','14년생 박예시입니다',
  '구매 문의 주세요','할인 코드 있어요','관심 줘','하하하ㅋㅋ','저 병원 직원 무식하네'
 ])assert.ok(validateIssueContext(text,article),text);
 for(const text of ['병원 지원을 끊은 정책에는 반대해요.','의료 지원이 부족해 안타까워요.','친구와 병원 지원 활동에 참여하고 싶어요.','김치를 기부하고 싶어요.'])assert.equal(validateIssueContext(text,article),'',text);
});
