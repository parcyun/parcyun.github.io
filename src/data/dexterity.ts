import {gameGuides} from './gameGuides';
// Publication time comes from the first public article commit; update modified
// only for real editorial changes, never automatically on every site build.
export const dexterityAuthor = {
  '@type': 'Person', '@id': 'https://parcyun.github.io/#parcyun',
  name: '박윤', alternateName: 'parcyun', url: 'https://parcyun.github.io/',
};
export const dexterityPosts = [{
  slug: 'oyster-sauce-pork-shoulder', title: '굴소스에 볶은 돼지 앞다리살', category: '요리',
  description: '얇게 썬 앞다리살과 애호박 또는 양파. 굴소스, 멸치액젓, 케첩, 발사믹 식초를 5:1:3:1로 섞어 마지막 2~3분에 버무린 볶음 기록.',
  href: '/dexterity/oyster-sauce-pork-shoulder/', image: '/images/dexterity/cooking/oyster-sauce-pork-shoulder.svg',
  imageAlt: '둥근 접시와 양념 비율을 그린 일러스트',
  datePublished: '2026-11-25T20:43:53+09:00', dateModified: '2026-11-25T20:43:53+09:00',
}, {
  slug: 'berri-estates-shiraz-2025', title: '베리 에스테이트 쉬라즈 2025', category: '와이너리',
  description: '베리 에스테이트 쉬라즈 2025 시음 기록. 가벼운 단맛과 부드러운 질감, 약한 타닌과 짧은 여운. 1만원 이하 호주 와인의 맛과 균형을 담았다.',
  href: '/dexterity/berri-estates-shiraz-2025/', image: '/images/dexterity/winery/berri-estates-shiraz-2025-corrected.png',
  imageAlt: '베리 에스테이트 쉬라즈 2025 와인병과 라벨',
  tags: ['호주', '쉬라즈', '스크루캡', '저가 · 1만원 이하'],
  datePublished: '2026-11-23T18:44:00+09:00', dateModified: '2026-11-23T21:56:03+09:00',
}, {
  slug: 'hyangmisa', title: '경주체육관 간판 아래, 향미사', category: '카페',
  description: '경주 카페 향미사에서 따뜻한 아메리카노를 테이크아웃하고 케냐 캄완기 AA TOP 워시드 원두를 구매한 기록. 경주체육관 간판과 매대 앞 바 좌석, 방문 당시 메뉴를 사진 9장과 함께 담았습니다.',
  href: '/dexterity/hyangmisa/', image: '/images/dexterity/hyangmisa/hyangmisa-exterior.png',
  imageAlt: '경주체육관 간판이 남아 있는 경주 카페 향미사 입구',
  datePublished: '2026-11-15T13:26:30+09:00', dateModified: '2026-11-21T16:39:45+09:00',
}, ...gameGuides.map(guide=>({slug:'guidebook/'+guide.id,title:guide.title,category:'가이드북',description:guide.description,href:`/dexterity/guidebook/${guide.id}/`,image:guide.thumbnail,imageAlt:`${guide.name} 가이드북`,datePublished:guide.id==='tenten-cross'?'2026-12-08':'2026-11-19',dateModified:guide.id==='tenten-cross'?'2026-12-08':guide.id==='geoweb'?'2026-12-03':'2026-11-20'}))];
