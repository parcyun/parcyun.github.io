import {timingSafeEqual} from 'node:crypto';
const modes=['instant','submit'],contents=['korean','subject','english'],levels=['easy','med','hard','challenge','expert'];
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const left=Buffer.from(a),right=Buffer.from(b);return left.length===right.length&&timingSafeEqual(left,right);};
const compare=(a,b)=>b.score*a.elapsedMs-a.score*b.elapsedMs||b.score-a.score||a.elapsedMs-b.elapsedMs;
const boardKey=({mode,content,level})=>{if(!modes.includes(mode)||!contents.includes(content)||!levels.includes(level))throw Error('랭킹 설정을 확인해 주세요.');return `${mode}_${content}_${level}`;};
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{16,128}$/.test(id);
function publicRecord(snapshot,participant){const record={id:participant.receiptId,nickname:String(participant.name||'플레이어').slice(0,20),score:snapshot.score,elapsedMs:snapshot.elapsedMs,maxCombo:snapshot.maxCombo||0,attempts:snapshot.attempts||0,playedAt:snapshot.playedAt,mode:snapshot.mode,content:snapshot.content,level:snapshot.level};boardKey(record);if(!safeId(record.id)||!Number.isFinite(record.score)||record.score<0||!Number.isFinite(record.elapsedMs)||record.elapsedMs<=0||!Number.isFinite(record.playedAt))throw Error('제출 가능한 완성 기록이 없습니다.');return record;}
const schoolName=value=>typeof value==='string'&&value.trim().length<=60&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const sanitize=row=>({id:row.id,...(schoolName(row.school)?{school:schoolName(row.school)}:{}),nickname:row.nickname,score:row.score,elapsedMs:row.elapsedMs,maxCombo:row.maxCombo,attempts:row.attempts,playedAt:row.playedAt,mode:row.mode,content:row.content,level:row.level});
export async function createRankings({rooms,now=()=>Date.now(),db}={}){
 if(!rooms?.rooms)throw Error('Room storage is required');
 if(db===undefined&&process.env.K_SERVICE){const{Firestore}=await import('@google-cloud/firestore');db=new Firestore({projectId:process.env.GOOGLE_CLOUD_PROJECT||'parcyun'});}
 const memory=new Map(),collection=key=>db.collection('tentenCrossRankings').doc(key).collection('entries');
 const expiresAt=room=>room.started+7200000;
 const active=room=>room&&now()<expiresAt(room);
 async function list(filters){const key=boardKey(filters);const rows=db?(await collection(key).orderBy('efficiency','desc').limit(100).get()).docs.map(d=>sanitize(d.data())):[...(memory.get(key)?.values()||[])];return{rows:rows.sort(compare).slice(0,100)};}
 function receipt({code,token,round}={}){const room=rooms.rooms.get(String(code));if(!active(room)||!Number.isInteger(round))throw Error('완성 기록을 찾을 수 없습니다.');const snapshot=room.roundRecords?.find(r=>r.round===round),participant=snapshot?.participants?.find(p=>equal(p.roomToken,token));if(!participant)throw Error('기록 제출 권한을 확인해 주세요.');return{receipt:{expiresAt:expiresAt(room),id:participant.receiptId,token:participant.receiptToken,record:publicRecord(snapshot,participant)}};}
 async function submit({receiptId,token,consent,school}={}){if(consent!==true)throw Error('공개 제출 동의가 필요합니다.');if(!safeId(receiptId))throw Error('기록 제출 권한을 확인해 주세요.');let record;for(const room of rooms.rooms.values()){if(!active(room))continue;for(const snapshot of room.roundRecords||[]){const participant=snapshot.participants?.find(p=>p.receiptId===receiptId&&equal(p.receiptToken,token));if(participant){record=publicRecord(snapshot,participant);break;}}if(record)break;}if(!record)throw Error('제출 가능한 완성 기록이 없습니다.');if(schoolName(school))record.school=schoolName(school);
 const key=boardKey(record);if(db){const ref=collection(key).doc(record.id);try{await ref.create({...record,efficiency:record.score*60000/record.elapsedMs});}catch(error){if(error.code!==6&&error.code!=='already-exists')throw error;record=sanitize((await ref.get()).data());}}else{const records=memory.get(key)||new Map();if(!records.has(record.id))records.set(record.id,record);else record=records.get(record.id);memory.set(key,records);}const{rows}=await list(record);const index=rows.findIndex(row=>row.id===record.id);return{record:sanitize(record),rank:index<0?null:1+rows.filter(row=>compare(row,record)<0).length};}
 return{receipt,submit,list};
}
