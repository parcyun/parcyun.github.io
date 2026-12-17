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
 for(const text of ['병원 지원을 끊은 정책에는 반대해요.','의료 지원이 부족해 안타까워요.','친구와 병원 지원 활동에 참여하고 싶어요.','의료 물품을 기부하고 싶어요.'])assert.equal(validateIssueContext(text,article),'',text);
});

test('comments need a learning contribution even when they mention the article subject',async()=>{
 const {readFileSync}=await import('node:fs');
 const {validateIssueContext}=await import('../server/geoweb-comments/context.mjs');
 const articles=JSON.parse(readFileSync(new URL('../server/geoweb-comments/article-context.json',import.meta.url),'utf8'));
 const tuna=articles['ao-2026-jp-shared-tuna'];
 for(const text of [
  '참다랑어를 초밥으로 만들면 맛있는데,,','참치대뱃살 초밥 급내게 비싸','고추참치',
  '맛있겠다','초밥이다람주이이이','근데 참치는 캔이지','냠냠','나도 먹고싶다'
 ])assert.match(validateIssueContext(text,tuna),/맛이나 먹는 이야기/,text);
 for(const text of [
  '참다랑어가 불쌍하다.','맛있어도 참다랑어가 줄어들지 않게 덜 먹을래요.',
  '참치 초밥을 자주 먹는데, 잡는 양은 어느 나라들이 함께 정하나요?',
  '초밥 소비가 늘면 남획이 심해질까요?','남획을 막는 참치 통조림을 고르고 싶어요.'
 ])assert.equal(validateIssueContext(text,tuna),'',text);
 assert.match(validateIssueContext('돌고래는 고기다 매우 맛있겠다',articles['ao-2026-cn-yangtze']),/맛이나 먹는 이야기/);
 const hunger=articles['am-ng-hunger-warning'];
 assert.equal(validateIssueContext('굶주린 아이들에게 필요한 음식을 만들어 나누고 싶어요.',hunger),'');
 assert.ok(validateIssueContext('아무튼 바나나 우유나 먹고 싶다',hunger));
 assert.equal(validateIssueContext('우리는 배부르게 먹는데 굶주린 아이들이 안타깝다.',hunger),'');
 assert.equal(validateIssueContext('음식을 나누자',hunger),'');
 assert.equal(validateIssueContext('우리나라도 저렇게 되지 않으면 좋겠다.',hunger),'');
 assert.equal(validateIssueContext('강 하나에 나라 11개가 붙어있다니 진짜 길다.',articles['am-eg-nile-cooperation']),'');
 const wildfire=articles['ea-2026-usa-wildfire-landscape'];
 assert.ok(validateIssueContext('산불 기사 보다가 집에 가고 싶다',wildfire));
 assert.equal(validateIssueContext('산불 위험을 줄이려면 집 근처의 풀을 어떻게 관리해야 하나요?',wildfire),'');

});

test('moderator feedback preserves brief empathy, local observations and concrete support',async()=>{
 const {readFileSync}=await import('node:fs');
 const {validateIssueContext}=await import('../server/geoweb-comments/context.mjs');
 const articles=JSON.parse(readFileSync(new URL('../server/geoweb-comments/article-context.json',import.meta.url),'utf8'));
 const valid=[
  ['am-lb-ceasefire-civilians','ㅠㅠ'],
  ['am-so-climate-food','대단하네요!'],
  ['am-ss-food-access','안 쓰는 학용품을 기부하고 용돈을 조금씩 모아 돕고 싶어요.'],
  ['ao-2026-jp-plastic','우리 동네 쓰레기가 일본으로 흘러가다니 미안해요.'],
  ['ao-2026-mn-dust','모래폭풍을 없애요.'],
  ['ea-2026-iceland-ice-future','지구 온도가 올라가지 않았으면 좋겠어요.'],
  ['ea-2026-ukraine-demining','언제 끝날까요?'],
  ['ea-2026-ukraine-humanitarian-access','거기에 친척이 살아요.'],
  ['ao-2026-kh-recovery','집을 못 가면 마음이 힘들겠어요.'],
  ['ao-2026-mn-dust','자연의 힘이 무섭구나.'],
  ['ao-2026-mn-dzud','밥을 못 먹는다니 음식을 소중하게 먹어야겠어.'],
  ['ea-2026-chile-fire','산불이 많이 났다니 너무 안타까워요.'],
  ['ea-2026-usa-wildfire-landscape','산 근처에서 불을 피우면 위험해요.']
 ];
 for(const [id,text] of valid)assert.equal(validateIssueContext(text,articles[id]),'',text);
 const tuna=articles['ao-2026-jp-shared-tuna'];
 for(const text of ['ㅋㅋㅋ','ㄱㄴㄷ','참치 초밥 만들면 맛있겠다','바나나','맞팔 해줘'])assert.ok(validateIssueContext(text,tuna),text);
});
