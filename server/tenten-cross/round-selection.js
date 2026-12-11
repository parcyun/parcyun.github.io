export const puzzleLimits={5:6,10:18,15:32,20:48};
export const puzzleMinimums={5:3,10:10,15:20,20:30};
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
 const selected=[],chosen=new Set(),frequency=new Map();for(const word of preferred)for(const ch of new Set(word.a))frequency.set(ch,(frequency.get(ch)||0)+1);
 const connectivity=word=>[...new Set(word.a)].reduce((sum,ch)=>sum+Math.log2(1+(frequency.get(ch)||0)),0)/Math.sqrt(word.a.length);
 const priority=(a,b)=>(usage.get(a.a)||0)-(usage.get(b.a)||0)||(last.get(a.a)??-1)-(last.get(b.a)??-1);
 const long=preferred.filter(w=>w.a.length>2).sort((a,b)=>priority(a,b)||connectivity(b)-connectivity(a)),anchorBudget=maxCandidates-Math.floor(maxCandidates/4),anchorCore=Math.ceil(anchorBudget*.85),anchors=[...long.slice(0,anchorCore),...shuffled(long.slice(anchorCore),random).sort(priority).slice(0,anchorBudget-anchorCore)],letters=new Map();for(const word of anchors)for(const ch of new Set(word.a))letters.set(ch,(letters.get(ch)||0)+1);
 // Prefer connected long anchors and matching short bridges within each rotation-priority band.
 const bridgeScore=word=>[...new Set(word.a)].reduce((sum,ch)=>sum+(letters.has(ch)?4+Math.log2(letters.get(ch)+1):0),0);
 const short=preferred.filter(w=>w.a.length===2).sort((a,b)=>priority(a,b)||bridgeScore(b)-bridgeScore(a));
 const add=w=>{if(selected.length<maxCandidates&&!chosen.has(w.a)){selected.push(w);chosen.add(w.a);}};
 anchors.forEach(add);const bridgeCore=Math.ceil((maxCandidates-selected.length)*.85);short.slice(0,bridgeCore).forEach(add);shuffled(short.slice(bridgeCore),random).sort(priority).forEach(add);preferred.forEach(add);
 return shuffled(selected,random);
}
export function rememberRound(history,words){return[...history,words.map(w=>w.a)].slice(-120);}
