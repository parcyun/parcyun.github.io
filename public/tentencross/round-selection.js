const limits={5:5,10:10,15:16,20:22};
const shuffled=(items,random)=>{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};
// Keep the generator bounded as the catalog grows; prefer unseen words, then least-recent use.
export function selectRoundPool(pool,{size=10,history=[],random=Math.random,maxCandidates=144}={}){
 const eligible=[...new Map(pool.filter(w=>w.a.length>=2&&w.a.length<=Math.min(5,size)).map(w=>[w.a,w])).values()];
 const usage=new Map(),last=new Map();history.forEach((round,index)=>{for(const answer of round){usage.set(answer,(usage.get(answer)||0)+1);last.set(answer,index);}});
 const ranked=shuffled(eligible,random).sort((a,b)=>(usage.get(a.a)||0)-(usage.get(b.a)||0)||(last.get(a.a)??-1)-(last.get(b.a)??-1));
 const target=limits[size]||10,unseen=ranked.filter(w=>!usage.has(w.a));
 const recent=new Set(history.slice(-4).flat()),fresh=ranked.filter(w=>!recent.has(w.a));
 const preferred=unseen.length>=Math.max(40,target*4)?unseen:fresh.length>=Math.max(40,target*4)?fresh:ranked;
 if(preferred.length<=maxCandidates)return preferred;
 const selected=[],selectedAnswers=new Set();
 // Retain short anchors as well as longer answers, particularly on compact boards.
 for(const length of[2,3,4,5])for(const entry of preferred.filter(w=>w.a.length===length).slice(0,Math.floor(maxCandidates/8))){selected.push(entry);selectedAnswers.add(entry.a);}
 for(const entry of preferred){if(selected.length>=maxCandidates)break;if(!selectedAnswers.has(entry.a)){selected.push(entry);selectedAnswers.add(entry.a);}}
 return shuffled(selected,random);
}
export function rememberRound(history,words){return[...history,words.map(w=>w.a)].slice(-120);}
