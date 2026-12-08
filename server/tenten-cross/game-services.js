const svg=body=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const GAME_SERVICES=[
{id:'spell',name:'스펠 드릴',en:'Spell Drill',href:'https://parcyun.github.io/spell-drill/',version:'2.2.0',icon:svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 9h.01M11 9h.01M15 9h.01M7 12h.01M11 12h.01M15 12h.01M7 15h10"/>')},
{id:'geo',name:'지오웹',en:'GeoWeb',href:'https://parcyun.github.io/world-map/',version:'1.4.0',icon:svg('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>')},
{id:'satury',name:'사투리',en:'satury',href:'https://parcyun.github.io/satury/',version:'0.2.0',icon:svg('<path d="M21 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 17-5Z"/><path d="M8 9h8M8 13h5"/>')},
{id:'tenten',name:'텐텐 크로스',en:'TenTen Cross',href:'/tenten-cross/',version:'0.4.0',icon:svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/><path d="M9 3h6v6H9zM3 15h6v6H3z" fill="currentColor"/>')}
];
export function currentGame(){const path=location.pathname;if(path.startsWith('/spell-drill'))return GAME_SERVICES[0];if(path.startsWith('/world-map'))return GAME_SERVICES[1];if(path.startsWith('/satury'))return GAME_SERVICES[2];return document.querySelector('#setup')||path.startsWith('/tenten-cross')?GAME_SERVICES[3]:null;}

if(['127.0.0.1','localhost'].includes(location.hostname)&&['4318','47583'].includes(location.port)){for(const service of GAME_SERVICES)service.href=`http://127.0.0.1:${service.id==='geo'?'47583':'4318'}${service.href}`;}
