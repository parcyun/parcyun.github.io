export const positions=w=>[...w.a].map((ch,i)=>({r:w.r+(w.d==='d'?i:0),c:w.c+(w.d==='a'?i:0),ch}));
