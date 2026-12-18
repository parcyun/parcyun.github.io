import test from'node:test';import assert from'node:assert/strict';import{createRankings}from'../server/tenten-cross/rankings.mjs';
const filters={mode:'instant',content:'korean',level:'easy'},now=1000000;
function snapshot(index=1,options={}){return{round:index,score:1200,elapsedMs:60000,maxCombo:8,attempts:1,playedAt:now,...filters,size:20,...options,participants:[{id:'player-'+index,name:'검증 플레이어',roomToken:'room-token-'+index,receiptId:'receipt-'+String(index).padStart(16,'0'),receiptToken:'receipt-token-'+index,...options.participant}]};}
async function setup(snapshots=[snapshot()]){const room={code:'123456',started:now-1000,phase:'ended',roundRecords:snapshots},rooms={rooms:new Map([[room.code,room]])},api=await createRankings({rooms,now:()=>now,db:null});return{api,room,rooms};}
const proof=s=>({receiptId:s.participants[0].receiptId,token:s.participants[0].receiptToken,consent:true});
const fields=['id','nickname','score','elapsedMs','maxCombo','attempts','playedAt','mode','content','level'].sort();
test('owner can retrieve finished-round proof even after ending; wrong owner cannot',async()=>{const{api}=await setup(),r=api.receipt({code:'123456',token:'room-token-1',round:1});assert.equal(r.receipt.id,snapshot().participants[0].receiptId);assert.equal(r.receipt.token,'receipt-token-1');assert.deepEqual(Object.keys(r.receipt.record).sort(),fields);assert.throws(()=>api.receipt({code:'123456',token:'another-player',round:1}));assert.throws(()=>api.receipt({code:'123456',token:'room-token-1',round:99}));});
test('public submission requires explicit consent and valid server-issued receipt',async()=>{const{api}=await setup();await assert.rejects(api.submit({...proof(snapshot()),consent:false}));await assert.rejects(api.submit({...proof(snapshot()),token:'wrong'}));await assert.rejects(api.submit({...proof(snapshot()),receiptId:'../../private'}));await assert.rejects(api.submit({...proof(snapshot()),token:'한'.repeat(15)}));assert.deepEqual(await api.list(filters),{rows:[]});});
test('submitted score overrides are ignored and repeat submission is idempotent',async()=>{const{api}=await setup(),p={...proof(snapshot()),score:99999999,elapsedMs:1,nickname:'forged',maxCombo:999};const first=await api.submit(p),again=await api.submit(p);assert.equal(first.record.score,1200);assert.equal(first.record.elapsedMs,60000);assert.equal(first.record.nickname,'검증 플레이어');assert.deepEqual(first,again);assert.equal((await api.list(filters)).rows.length,1);});
test('sorting uses score/time across all board sizes and filters isolate modes/content/difficulty',async()=>{const snapshots=[snapshot(1),snapshot(2,{score:1000,elapsedMs:10000,size:5}),snapshot(3,{mode:'submit'}),snapshot(4,{content:'english'}),snapshot(5,{level:'expert'})],{api}=await setup(snapshots);for(const s of snapshots)await api.submit(proof(s));const rows=(await api.list(filters)).rows;assert.deepEqual(rows.map(r=>r.id),[snapshots[1].participants[0].receiptId,snapshots[0].participants[0].receiptId]);assert.equal((await api.list({...filters,mode:'submit'})).rows.length,1);assert.equal((await api.list({...filters,content:'english'})).rows.length,1);assert.equal((await api.list({...filters,level:'expert'})).rows.length,1);await assert.rejects(api.list({...filters,mode:'unknown'}));});
test('public responses contain no room credentials, avatar, player id, or size',async()=>{const s=snapshot(1,{participant:{avatar:'private-avatar',name:'안전한 이름'}}),{api}=await setup([s]),result=await api.submit(proof(s)),rows=(await api.list(filters)).rows;assert.deepEqual(Object.keys(result.record).sort(),fields);assert.deepEqual(Object.keys(rows[0]).sort(),fields);const text=JSON.stringify({result,rows});for(const value of['room-token','receipt-token','123456','private-avatar','player-1'])assert.equal(text.includes(value),false);});
test('expired rooms cannot retrieve or publish receipts',async()=>{const{api,room}=await setup();room.started=now-7200001;assert.throws(()=>api.receipt({code:'123456',token:'room-token-1',round:1}));await assert.rejects(api.submit(proof(snapshot())));});
test('public list caps at100 and returns null rank outside top100',async()=>{const snapshots=Array.from({length:101},(_,i)=>snapshot(i+1,{score:10000-i})),{api}=await setup(snapshots);let last;for(const s of snapshots)last=await api.submit(proof(s));assert.equal((await api.list(filters)).rows.length,100);assert.equal(last.rank,null);});
test('Firestore store writes only sanitized data and repeated create reads existing entry',async()=>{
 const documents=new Map(),orders=[];let creates=0;
 function entriesFor(board){
  return {
   doc(id){const key=board+'/'+id;return {
    async create(value){creates++;if(documents.has(key))throw Object.assign(Error('exists'),{code:6});documents.set(key,value);},
    async get(){return {data:()=>documents.get(key)};}
   };},
   orderBy(field,direction){orders.push([field,direction]);return {
    limit(n){assert.equal(n,100);return {async get(){return {docs:[...documents.entries()].filter(([key])=>key.startsWith(board+'/')).sort((a,b)=>b[1].efficiency-a[1].efficiency).slice(0,n).map(([,value])=>({data:()=>value}))};}};}
   };}
  };
 }
 const db={collection(name){assert.equal(name,'tentenCrossRankings');return {doc(board){return {collection(name){assert.equal(name,'entries');return entriesFor(board);}};}};}};
 const s=snapshot(),room={started:now,roundRecords:[s]},api=await createRankings({rooms:{rooms:new Map([['123456',room]])},now:()=>now,db});
 const one=await api.submit(proof(s)),two=await api.submit(proof(s));assert.deepEqual(one,two);assert.equal(documents.size,1);assert.equal(creates,2);assert.ok(orders.every(o=>o[0]==='efficiency'&&o[1]==='desc'));assert.deepEqual(Object.keys([...documents.values()][0]).sort(),[...fields,'efficiency'].sort());
});
test('school is optional, consent gated and immutable on repeated submission',async()=>{
 const s=snapshot(),{api}=await setup([s]);
 const data={...proof(s),school:' 예시초등학교 ',schoolInfo:{address:'private'}};
 await assert.rejects(api.submit({...data,consent:false}));
 assert.deepEqual((await api.list(filters)).rows,[]);
 const first=await api.submit(data);
 assert.equal(first.record.school,'예시초등학교');
 assert.deepEqual(await api.submit({...data,school:'다른학교'}),first);
 assert.deepEqual((await api.list(filters)).rows,[first.record]);
 assert.equal('schoolInfo' in first.record,false);
});
