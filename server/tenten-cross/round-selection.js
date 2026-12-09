export const puzzleLimits={5:6,10:18,15:32,20:48};
export const puzzleMinimums={5:3,10:10,15:20,20:20};
const shuffled=(items,random)=>{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};
// Keep the generator bounded as the catalog grows; prefer unseen words, then least-recent use.
export function selectRoundPool(pool,{size=10,history=[],random=Math.random,maxCandidates=144,allowRepeats=false}={}){
 const eligible=[...new Map(pool.filter(w=>w.a.length>=2&&w.a.length<=Math.min(5,size)).map(w=>[w.a,w])).values()];
 const usage=new Map(),last=new Map();history.forEach((round,index)=>{for(const answer of round){usage.set(answer,(usage.get(answer)||0)+1);last.set(answer,index);}});
 const ranked=shuffled(eligible,random).sort((a,b)=>(usage.get(a.a)||0)-(usage.get(b.a)||0)||(last.get(a.a)??-1)-(last.get(b.a)??-1));
 const target=puzzleLimits[size]||10,unseen=ranked.filter(w=>!usage.has(w.a));
 const recent=new Set(history.slice(-4).flat()),fresh=ranked.filter(w=>!recent.has(w.a));
 const preferred=allowRepeats?ranked:unseen.length>=Math.max(40,target*2)?unseen:fresh.length>=Math.max(40,target*2)?fresh:ranked;
 if(preferred.length<=maxCandidates)return preferred;
 const selected=[],chosen=new Set(),long=preferred.filter(w=>w.a.length>2),letters=new Set(long.flatMap(w=>[...w.a]));
 // Keep scarce long anchors and two-letter links that connect their syllables.
 const short=preferred.filter(w=>w.a.length===2).sort((a,b)=>[...b.a].filter(ch=>letters.has(ch)).length-[...a.a].filter(ch=>letters.has(ch)).length);
 const add=w=>{if(selected.length<maxCandidates&&!chosen.has(w.a)){selected.push(w);chosen.add(w.a);}};
 long.slice(0,maxCandidates-Math.floor(maxCandidates/4)).forEach(add);short.forEach(add);preferred.forEach(add);
 return shuffled(selected,random);
}
export function rememberRound(history,words){return[...history,words.map(w=>w.a)].slice(-120);}
