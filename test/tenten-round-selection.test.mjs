import{test}from'node:test';import assert from'node:assert/strict';
import{selectRoundPool,rememberRound}from'../public/tentencross/round-selection.js';
import{poolFor,buildPuzzle}from'../public/tentencross/data.js';
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
test('candidate selection is unique and bounded for large expert catalogs',()=>{const pool=Array.from({length:4000},(_,i)=>({a:'가'+String.fromCharCode(0xac00+i),q:'test'}));const chosen=selectRoundPool(pool,{history:[],random:random(3)});assert.equal(chosen.length,144);assert.equal(new Set(chosen.map(w=>w.a)).size,144);assert.ok(chosen.every(w=>pool.includes(w)));});
test('unseen candidates are used before old answers and every eligible word can enter the rotation',()=>{const pool=Array.from({length:500},(_,i)=>({a:'나'+String.fromCharCode(0xac00+i),q:'test'}));let history=[];const seen=new Set();for(let i=0;i<5;i++){const selected=selectRoundPool(pool,{history,random:random(i+1)});if(seen.size<300)assert.ok(selected.every(w=>!seen.has(w.a)));history=rememberRound(history,selected);selected.forEach(w=>seen.add(w.a));}assert.equal(seen.size,500);});
test('recent rounds remain excluded when a sufficient unused pool remains',()=>{const pool=poolFor('korean','easy','mix');let history=[];const first=buildPuzzle(selectRoundPool(pool,{size:5,history,random:random(7)}),5);history=rememberRound(history,first);const second=buildPuzzle(selectRoundPool(pool,{size:5,history,random:random(13)}),5);assert.ok(second.every(w=>!first.some(p=>p.a===w.a)));});
test('small exhausted pools are usable and private history stays bounded',()=>{const pool=[{a:'학교',q:'school'},{a:'교실',q:'classroom'}];assert.equal(selectRoundPool(pool,{history:[['학교','교실']]}).length,2);let history=Array.from({length:120},()=>['학교']);history=rememberRound(history,pool);assert.equal(history.length,120);assert.deepEqual(history.at(-1),['학교','교실']);});

test('rooms retain rotation history across checkpoints without broadcasting it',async()=>{
 const{Rooms}=await import('../server/tenten-cross/room-engine.mjs');let now=100000;const rooms=new Rooms(()=>{},()=>now),created=rooms.create({mode:'submit',size:10,level:'easy',content:'korean'}),first=created.room.words.map(w=>w.a);
 const room=rooms.rooms.get(created.room.code);assert.ok(!('wordHistory'in rooms.view(room)));assert.deepEqual(room.wordHistory,[first]);
 for(let i=0;i<created.room.words.length;i++)rooms.action(room.code,created.player.token,{type:'answer',index:i,cells:[...created.room.words[i].a]});rooms.action(room.code,created.player.token,{type:'submitAll'});now+=1001;rooms.tick();assert.ok(room.words.every(w=>!first.includes(w.a)));assert.equal(room.wordHistory.length,2);
 const restored=JSON.parse(JSON.stringify(room)),other=new Rooms(()=>{},()=>now);other.rooms.set(restored.code,restored);const previous=restored.words.map(w=>w.a);other.newRound(restored);assert.ok(restored.words.every(w=>!previous.includes(w.a)));assert.equal(restored.wordHistory.length,3);assert.ok(!('wordHistory'in other.view(restored)));
});
test('legacy room checkpoints seed rotation from the current words',async()=>{
 const{Rooms}=await import('../server/tenten-cross/room-engine.mjs');const rooms=new Rooms(),created=rooms.create({mode:'submit',size:5,level:'easy',content:'korean'}),room=rooms.rooms.get(created.room.code),first=room.words.map(w=>w.a);delete room.wordHistory;rooms.newRound(room);assert.ok(room.words.every(w=>!first.includes(w.a)));assert.deepEqual(room.wordHistory[0],first);
});
