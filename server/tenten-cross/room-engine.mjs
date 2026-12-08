import {randomInt,randomBytes} from 'node:crypto';
import {banks,poolFor,buildPuzzle,positions} from './data.js';
import {subjectPool} from './subject-settings.js';
import './shared/scoring.js';
const scoring=globalThis.SpellScoring;
const safeAvatar=v=>{if(typeof v!=='string')return '';if(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(v)&&v.length<180000)return v;if(/^\/images\/[a-zA-Z0-9_./-]+$/.test(v))return v;try{const u=new URL(v);if(u.protocol==='https:'&&u.hostname.endsWith('.googleusercontent.com'))return v;}catch{}return '';};
export class Rooms{
 constructor(onUpdate=()=>{},now=()=>Date.now()){this.rooms=new Map();this.onUpdate=onUpdate;this.now=now;}
 config(c){if(!c||![5,10,15,20].includes(c.size)||!['instant','submit'].includes(c.mode)||!['easy','med','hard','challenge','expert'].includes(c.level)||!['korean','english','subject'].includes(c.content))throw Error('게임 설정이 올바르지 않습니다.');if(c.content==='subject'){const s=c.subjectConfig;if(!s||!['mix','subjects'].includes(s.mode)||!['all','1','2'].includes(s.semester)||!['easy','normal','hard','expert'].includes(s.difficulty)||!Array.isArray(s.subjects)||!s.subjects.length||s.subjects.some(k=>!['국어','수학','과학','사회'].includes(k)))throw Error('교과 설정을 확인해 주세요.');}const result=structuredClone(c);if(result.content==='subject')result.level=({easy:'easy',normal:'med',hard:'hard',expert:'expert'})[result.subjectConfig.difficulty];return result;}
 player(profile={}){return{id:randomBytes(9).toString('hex'),token:randomBytes(24).toString('hex'),name:String(profile.name||'플레이어').slice(0,20),avatar:safeAvatar(profile.avatar),online:true,lastSeen:this.now()};}
 create(config,profile){if(this.rooms.size>=200)throw Error('잠시 후 다시 시작해 주세요.');let code;do{code=String(randomInt(100000,1000000));}while(this.rooms.has(code));const host=this.player(profile),r={code,config:this.config(config),host:host.id,players:[host],score:0,combo:0,bestCombo:0,started:this.now(),revision:0,round:0,events:[],phase:'playing'};this.newRound(r);this.rooms.set(code,r);return{room:this.view(r),player:{id:host.id,token:host.token}};}
 get(code){const r=this.rooms.get(code);if(!r||r.phase==='ended')throw Error('진행 중인 게임을 찾을 수 없습니다. 코드를 확인해 주세요.');return r;}
 join(code,profile){const r=this.get(code);if(r.players.length>=50)throw Error('이 게임은 최대 50명까지 참가할 수 있습니다.');const p=this.player(profile);r.players.push(p);this.publish(r);return{room:this.view(r),player:{id:p.id,token:p.token}};}
 auth(r,token){const p=r.players.find(p=>p.token===token);if(!p)throw Error('참가 정보가 만료되었습니다. 다시 참가해 주세요.');return p;}
 view(r){const{roundRecords,...visible}=r;return structuredClone({...visible,serverNow:this.now(),players:r.players.map(({token,lastSeen,...p})=>p)});}
 publish(r,event){r.revision++;if(event)r.event={...event,id:r.revision};this.onUpdate(r.code,this.view(r));}
 newRound(r){const pool=r.config.content==='subject'?subjectPool(banks,r.config.subjectConfig):poolFor(r.config.content,r.config.level,r.config.subject);r.layout=['compact','wide','tall','branching'][randomInt(4)];r.words=buildPuzzle(pool,r.config.size,r.layout);const signature=r.words.map(w=>w.a+':'+w.r+','+w.c+','+w.d).join('|');if(signature===r.signature){for(const w of r.words){[w.r,w.c]=[w.c,w.r];w.d=w.d==='a'?'d':'a';}r.words.sort((a,b)=>a.r-b.r||a.c-b.c);r.words.forEach((w,i)=>w.n=i+1);}r.signature=r.words.map(w=>w.a+':'+w.r+','+w.c+','+w.d).join('|');r.round++;r.roundStarted=this.now();r.roundScoreStart=r.score;r.values={};r.solved=[];r.hinted=[];r.hintCounts={};r.submitAttempts=0;r.savedWords=[];r.wordTimes={};r.phase='playing';r.deadline=this.now()+5000;r.celebrationUntil=0;}
 online(code,token,value){const r=this.get(code),p=this.auth(r,token);p.lastSeen=this.now();if(p.online!==value){p.online=value;this.publish(r);}return p;}
 action(code,token,action){const r=this.get(code),p=this.auth(r,token);p.lastSeen=this.now();if(action.type==='leave'){if(p.id===r.host){r.phase='ended';this.publish(r,{type:'ended',actor:p.id});}else{r.players=r.players.filter(x=>x!==p);this.publish(r);}return this.view(r);}
 if(action.type==='heartbeat'){if(!p.online){p.online=true;this.publish(r);}return this.view(r);}
 if(r.phase!=='playing')return this.view(r);
 if(r.config.level==='expert'&&this.now()>=r.deadline){r.phase='ended';this.publish(r,{type:'timeout'});return this.view(r);}
 const i=Number(action.index),w=r.words[i];if(!w&&action.type!=='submitAll')throw Error('낱말을 다시 선택해 주세요.');
 const filled=w=>positions(w).every(p=>r.values[`${p.r},${p.c}`]);const correct=w=>positions(w).every(p=>r.values[`${p.r},${p.c}`]===p.ch);
 if(action.type==='focus'){r.wordTimes[i]??=this.now();return this.view(r);}
 if(action.type==='hint'){if(r.solved.includes(i))return this.view(r);r.hintCounts||={};r.hintCounts[i]=(r.hintCounts[i]||0)+1;r.wordTimes[i]??=this.now();if(!r.hinted.includes(i))r.hinted.push(i);const point=positions(w).find(p=>r.values[`${p.r},${p.c}`]!==p.ch);if(point)r.values[`${point.r},${point.c}`]=point.ch;this.publish(r,{type:'hint',actor:p.id,index:i});return this.view(r);}
 let amount=0,answer='';if(action.type==='answer'){
  const raw=Array.isArray(action.cells)?action.cells:String(action.answer||'').trim().normalize('NFC').toUpperCase().split('');
  const cells=Array.from({length:w.a.length},(_,j)=>String(raw[j]||'').normalize('NFC').toUpperCase());
  const valid=raw.length<=w.a.length&&cells.every(ch=>ch===''||(r.config.content==='english'?/^[A-Z]$/:/^[가-힣]$/).test(ch));
  if(r.config.mode==='submit'){
   if(!valid)return{...this.view(r),error:'invalid'};
   if(!cells.some(Boolean))return{...this.view(r),error:'empty'};
   positions(w).forEach((point,j)=>{const key=`${point.r},${point.c}`;if(cells[j])r.values[key]=cells[j];else delete r.values[key];});
   r.savedWords||=[];if(cells.every(Boolean)&&!r.savedWords.includes(i)){r.savedWords.push(i);r.deadline=this.now()+5000;}
  }else{
   answer=cells.join('');if(!valid||cells.some(ch=>!ch)||answer!==w.a){r.combo=0;this.publish(r);return{...this.view(r),error:'wrong'};}
   if(r.solved.includes(i))return this.view(r);
   positions(w).forEach((point,j)=>r.values[`${point.r},${point.c}`]=cells[j]);r.solved.push(i);amount=1;r.deadline=this.now()+5000;
  }
 }
 if(action.type==='submitAll'){if(r.config.mode!=='submit'||!r.words.every(filled))return this.view(r);r.submitAttempts=(r.submitAttempts||0)+1;if(!r.words.every(correct)){this.publish(r,{type:'attempt',actor:p.id});return{...this.view(r),error:'mismatch'};}amount=r.words.length;answer=r.words.map(w=>w.a).join('');r.solved=r.words.map((w,i)=>i);}
 let gain;if(amount){const seconds=Math.max(0,(this.now()-(r.config.mode==='submit'?r.roundStarted:(r.wordTimes[i]??r.roundStarted)))/1000);const base=({easy:100,med:200,hard:300,challenge:300,expert:300})[r.config.level];if(r.config.mode==='submit'){r.combo=0;const baseTotal=r.words.reduce((sum,w,j)=>sum+Math.floor(base*2*scoring.hintMultiplier(r.hintCounts?.[j]||0)),0);const attempts=r.submitAttempts||1;const attemptRate=Math.max(0,.5-(attempts-1)*.1);const attemptBonus=Math.round(baseTotal*attemptRate);const speedBonus=Math.round(baseTotal*.5*Math.max(0,1-seconds/Math.max(15,r.words.length*8)));const ordinary=scoring.calculateCorrectGain({baseScore:baseTotal,speedBonus,comboCount:0});gain={...ordinary,total:ordinary.total+attemptBonus,attemptBonus,attempts,elapsedSeconds:seconds,hideCombo:true,hintRate:baseTotal/(base*2*r.words.length),speedTag:speedBonus>0?'QUICK':''};}else{r.combo++;r.bestCombo=Math.max(r.bestCombo,r.combo);let strokes=0;for(const ch of answer)strokes+=/[가-힣]/.test(ch)?2.5:1;const ratio=seconds/(strokes/6+1.5),speedBonus=ratio<=.9?100:ratio<=1.15?50:ratio<=1.5?20:0;const hintCount=r.hintCounts?.[i]||0;gain={...scoring.calculateCorrectGain({baseScore:base,speedBonus,comboCount:r.combo,hintCount}),hintUsed:hintCount>0,hintCount,hintRate:scoring.hintMultiplier(hintCount),elapsedSeconds:seconds,speedTag:speedBonus===100?'LIGHTNING':speedBonus===50?'FAST':speedBonus===20?'QUICK':''};}r.score+=gain.total;r.totalSolved=(r.totalSolved||0)+amount;}
 if(r.solved.length===r.words.length){const record={round:r.round,score:r.score-r.roundScoreStart,elapsedMs:Math.max(1000,this.now()-r.roundStarted),maxCombo:r.config.mode==='submit'?0:r.bestCombo,attempts:r.submitAttempts||0,playedAt:this.now(),mode:r.config.mode,content:r.config.content,level:r.config.level,size:r.config.size,participants:r.players.map(p=>({id:p.id,name:p.name,roomToken:p.token,receiptId:randomBytes(16).toString('hex'),receiptToken:randomBytes(24).toString('hex')}))};r.roundRecords=[...(r.roundRecords||[]),record].slice(-20);r.phase='celebrating';r.celebrationUntil=this.now()+1000;}
 this.publish(r,{type:r.phase==='celebrating'?'complete':gain?'correct':'saved',actor:p.id,index:i,gain});return this.view(r);}
 tick(){for(const r of this.rooms.values()){if(r.phase==='celebrating'&&this.now()>=r.celebrationUntil){this.newRound(r);this.publish(r,{type:'round'});}if(r.phase==='playing'&&r.config.level==='expert'&&this.now()>=r.deadline){r.phase='ended';this.publish(r,{type:'timeout'});}let changed=false;for(const p of r.players)if(p.online&&this.now()-p.lastSeen>12000){p.online=false;changed=true;}if(changed)this.publish(r);if(this.now()-r.started>7200000)this.rooms.delete(r.code);}}
}
