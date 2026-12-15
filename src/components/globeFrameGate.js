// Compare visible inputs, not elapsed time: keep full resolution and frame rate while moving.
export function createGlobeFrameGate(){let previous=null;return (values,animated=false)=>{const changed=animated||!previous||values.length!==previous.length||values.some((value,index)=>value!==previous[index]);if(changed)previous=values;return changed;};}
