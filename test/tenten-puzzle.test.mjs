import assert from 'node:assert/strict';
import {test} from 'node:test';
import {poolFor,buildPuzzle,positions,banks} from '../public/tentencross/data.js';
import {readFileSync} from 'node:fs';
const seeded=(seed,run)=>{const original=Math.random;let state=seed;Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);try{return run();}finally{Math.random=original;}};
function structure(words,size){
 const cells=new Map();
 for(const [i,w] of words.entries()){
  assert.ok(w.a.length>=2&&w.a.length<=5,w.a);
  for(const p of positions(w)){
   assert.ok(p.r>=0&&p.r<size&&p.c>=0&&p.c<size);
   const key=`${p.r},${p.c}`,old=cells.get(key);
   if(old){assert.equal(old.ch,p.ch);assert.ok(!old.words.some(j=>words[j].d===w.d));old.words.push(i);}else cells.set(key,{...p,words:[i]});
  }
 }
 for(const p of cells.values())for(const [dr,dc]of[[0,1],[1,0]]){
  const q=cells.get(`${p.r+dr},${p.c+dc}`);if(q)assert.ok(p.words.some(i=>q.words.includes(i)),`unclued adjacency at ${p.r},${p.c}`);
 }
 const edges=words.map(()=>new Set());for(const p of cells.values())for(const i of p.words)for(const j of p.words)if(i!==j)edges[i].add(j);
 const seen=new Set([0]),todo=[0];while(todo.length)for(const j of edges[todo.pop()])if(!seen.has(j)){seen.add(j);todo.push(j);}
 assert.equal(seen.size,words.length,'one connected crossword');return edges;
}
test('banks and generated crosswords contain only 2–5-letter entries with no unclued touching runs',()=>{
 for(const levels of Object.values(banks))for(const level of levels)for(const w of level)assert.ok(w.a.length>=2&&w.a.length<=5,w.a);
 for(const size of[5,10,15,20])for(const content of['korean','english','subject'])for(const level of['easy','med','hard','challenge','expert'])for(const subject of content==='subject'?['mix','국어','수학','과학','사회']:['mix'])seeded(size+level.length,()=>structure(buildPuzzle(poolFor(content,level,subject),size),size));
});
test('seeded Korean boards branch instead of forming one staircase chain and grow with size',()=>{
 const pool=poolFor('korean','easy','mix'),shapes=new Set();
 for(const layout of['compact','wide','tall','branching'])for(let seed=1;seed<=12;seed++){
  const counts=[];
  for(const size of[5,10,15,20])seeded(seed,()=>{const words=buildPuzzle(pool,size,layout),edges=structure(words,size);counts.push(words.length);assert.ok(edges.some(e=>e.size>=(size===5?2:3)),`${layout}/${seed}/${size}: needs a branch hub`);if(size===15)shapes.add([...new Set(words.flatMap(positions).map(p=>`${p.r},${p.c}`))].sort().join(';'));});
  for(const[i,min]of[5,11,25,35].entries())assert.ok(counts[i]>=min,`${layout}/${seed}: dense counts ${counts}`);for(let i=1;i<counts.length;i++)assert.ok(counts[i]>counts[i-1]);
 }
 assert.ok(shapes.size>=30,`${shapes.size} different layouts`);
});
test('browser and authoritative server share the generator and word bank',()=>{for(const file of['data.js','word-bank.generated.js','puzzle-positions.js','round-selection.js','subject-settings.js'])assert.equal(readFileSync(new URL('../public/tentencross/'+file,import.meta.url),'utf8'),readFileSync(new URL('../server/tenten-cross/'+file,import.meta.url),'utf8'));});

test('five-letter answers are available at every general level and appear in larger generated boards',()=>{
 for(const level of ['easy','med','hard','challenge','expert'])assert.ok(poolFor('korean',level,'mix').filter(w=>w.a.length===5).length>=8,level);
 for(const subject of ['국어','수학','과학','사회'])assert.ok(poolFor('subject','expert',subject).some(w=>w.a.length===5),subject);
 for(const size of [15,20]){let fiveCount=0;for(let seed=1;seed<=12;seed++)seeded(seed,()=>{fiveCount+=buildPuzzle(poolFor('korean','easy','mix'),size).filter(w=>w.a.length===5).length;});assert.ok(fiveCount>=12,`${size}: ${fiveCount} five-letter entries over 12 boards`);}
});
