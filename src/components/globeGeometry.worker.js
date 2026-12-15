import {buildGlobeGeometry} from './globeGeometry.js';
self.onmessage=({data})=>{try{const result=buildGlobeGeometry(data.world,data.renderWorld,data.colors,data.maxStep);self.postMessage(result,Object.values(result).flatMap(group=>Object.values(group).map(array=>array.buffer)));}catch(error){self.postMessage({error:String(error)});}};
