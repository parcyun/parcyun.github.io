export async function loadGlobeGeometry(world,renderWorld,colors,maxStep=2){
 if(typeof Worker!=='undefined')try{return await new Promise((resolve,reject)=>{const worker=new Worker(new URL('./globeGeometry.worker.js',import.meta.url),{type:'module'});const timer=setTimeout(()=>finish(new Error('Geometry worker timeout')),15000);function finish(error,data){clearTimeout(timer);worker.terminate();error?reject(error):resolve(data);}worker.onmessage=({data})=>finish(data.error?new Error(data.error):null,data);worker.onerror=event=>finish(new Error(event.message));worker.postMessage({world,renderWorld,colors,maxStep});});}catch(error){console.warn('Geometry worker unavailable; preparing map locally.',error);}
 await new Promise(resolve=>setTimeout(resolve,0));
 const {buildGlobeGeometry}=await import('./globeGeometry.js');return buildGlobeGeometry(world,renderWorld,colors,maxStep);
}
