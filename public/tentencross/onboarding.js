const seenKey='ps:tenten:onboarding:v0.4.0';
const guideUrl='https://parcyun.github.io/dexterity/guidebook/tenten-cross/';
const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./onboarding.css',import.meta.url);document.head.append(css);
const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
export function openFirstVisitGuide({force=false}={}){
 if(!force)try{if(localStorage.getItem(seenKey)==='seen')return;}catch{}
 if(document.querySelector('.tenten-onboarding[open]'))return;
 const en=document.documentElement.lang==='en';
 const steps=en?[
  ['Hello, I made TenTen Cross.','Crossing words give each other a clue. I made this game so you can explore familiar words and new ideas, one answer at a time.'],
  ['Choose how to play','Cross Check reveals each correct word. In Super Summit, only the host submits the completed board for grading. Choose your board size, difficulty and clue content.','home'],
  ['Read, type and connect','Choose a clue, type the whole word and press Enter. Shift+Enter gives a hint and reduces that word’s base points. Complete the board to reach the next round.','play'],
  ['Play together and keep your record','Friends can join with your six-digit game code. Review your score and round on the result screen; rankings compare score per time across board sizes.','ranking']
 ]:[
  ['안녕하세요, 텐텐크로스를 만든 개발자예요.','한 낱말을 풀면 다른 낱말의 실마리가 보이죠. 익숙한 말과 새로운 지식을 서로 이어 가며 즐겁게 익힐 수 있는 십자말풀이를 만들었어요.'],
  ['나에게 맞는 게임부터 골라요','Cross Check는 낱말마다 정답을 확인해요. Super Summit은 모든 칸을 채우고 방장이 제출하면 채점해요. 게임 크기·난이도·문제 내용을 골라 시작하세요.','home'],
  ['힌트를 읽고 낱말을 이어 풀어요','문제를 고르고 낱말 전체를 입력한 뒤 Enter를 누르세요. Shift+Enter로 힌트를 보면 해당 낱말의 기본 점수가 줄어요. 모두 맞히면 다음 라운드로 이어져요.','play'],
  ['친구와 함께, 나만의 기록까지','6자리 게임 코드로 친구를 초대할 수 있어요. 종료 화면에서 점수와 최대 라운드를 확인하세요. 랭킹은 게임 크기를 합쳐 소요 시간 대비 점수로 비교해요.','ranking']
 ];
 let page=0;
 const dialog=node('dialog','tenten-onboarding');dialog.setAttribute('aria-labelledby','tenten-onboarding-title');
 const kicker=node('div','tenten-onboarding-kicker','A NOTE FROM THE DEVELOPER');
 const heading=node('div','tenten-onboarding-heading'),avatar=node('img');avatar.src='/images/dexter-base-character-01.png';avatar.alt='Dexter';avatar.width=48;avatar.height=48;
 const title=node('h2');title.id='tenten-onboarding-title';heading.append(avatar,title);
 const image=node('img','tenten-onboarding-shot');image.width=1280;image.height=720;
 const text=node('p'),sign=node('p','tenten-onboarding-sign',en?'Let’s connect one word at a time. — parcyun':'몇 번 틀려도 괜찮아요. 한 낱말씩 함께 이어 가 봐요. — parcyun');
 const guide=node('a','tenten-onboarding-link',en?'Full guide and screenshots ↗':'서비스 소개 · 사용 방법 ↗');guide.href=guideUrl;guide.target='_blank';guide.rel='noopener';
 const nav=node('nav','tenten-onboarding-nav');nav.setAttribute('aria-label',en?'Guide pages':'가이드 페이지');
 const prev=node('button','',en?'Previous':'이전'),count=node('span'),next=node('button','',en?'Next':'다음');prev.type=next.type='button';count.setAttribute('aria-live','polite');nav.append(prev,count,next);
 const start=node('button','tenten-onboarding-start',en?'Start playing':'시작하기');start.type='button';
 function render(){const item=steps[page];title.textContent=item[0];text.textContent=item[1];image.hidden=!item[2];if(item[2]){image.src=`/images/guides/tenten/v052/${item[2]}.png`;image.alt=item[0]+(en?' — game screen':' · 실제 게임 화면');}sign.hidden=page!==0;prev.disabled=page===0;next.disabled=page===steps.length-1;count.textContent=`${page+1} / ${steps.length}`;dialog.scrollTop=0;}
 prev.onclick=()=>{if(page){page--;render();}};next.onclick=()=>{if(page<steps.length-1){page++;render();}};start.onclick=()=>dialog.close();
 dialog.append(kicker,heading,image,text,sign,guide,nav,start);document.body.append(dialog);
 dialog.addEventListener('close',()=>{try{localStorage.setItem(seenKey,'seen');}catch{}dialog.remove();},{once:true});render();dialog.showModal();
}
