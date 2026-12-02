// Keep markers mounted through exit fades; interrupted filters reverse from the current opacity.
export function advanceIssueMarkerFade(state,target,dt,reducedMotion=false){
  const value=state.value??0;
  if(reducedMotion){Object.assign(state,{value:target,from:target,target,elapsed:0});return target;}
  if(state.target!==target)Object.assign(state,{from:value,target,elapsed:0});
  state.elapsed=(state.elapsed||0)+Math.min(.1,Math.max(0,dt));
  const progress=Math.min(1,state.elapsed/(target? .24:.18));
  state.value=state.from+(target-state.from)*(1-Math.pow(1-progress,3));
  if(progress===1)state.value=target;
  return state.value;
}
