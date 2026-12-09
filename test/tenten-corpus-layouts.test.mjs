import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../server/tenten-cross/room-engine.mjs';

// Covers the actual UI settings through Rooms, including its bounded fallback.
// The layout comes from crypto; the failure label records it for reproduction.
for(const subject of ['국어','수학','과학','사회']){
 for(const difficulty of ['easy','normal','hard','expert']){
  for(const semester of ['1','2']){
   test(`20×20 ${subject} ${difficulty} semester ${semester} retains at least20 clues`,()=>{
    const previousRandom=Math.random;
    let seed=1;
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    try{
     const rooms=new Rooms(()=>{},()=>100000);
     const session=rooms.create({size:20,mode:'instant',level:'easy',content:'subject',subject,
      subjectConfig:{mode:'subjects',subjects:[subject],difficulty,semester}});
     assert.ok(session.room.words.length>=20,
      `${subject}/${difficulty}/${semester}, LCG seed1, ${session.room.layout}: ${session.room.words.length} clues`);
    }finally{Math.random=previousRandom;}
   });
  }
 }
}
