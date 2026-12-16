// Keep source lon/lat and country areas. Only adjust the final cartogram coordinates.
export function regularizeGeoCartogram(features){
  const rad=Math.PI/180, merc=y=>Math.asinh(Math.tan(y*rad))/rad, lat=y=>Math.atan(Math.sinh(y*rad))/rad;
  const round=x=>Math.round(x*1e6)/1e6;
  const rings=(n,c)=>features.find(f=>f.properties.n===n&&f.properties.c===c).geometry.coordinates.map(p=>p[0]);
  const area=points=>Math.abs(points.slice(1).reduce((sum,[x,y],i)=>sum+x*points[i][1]-y*points[i][0],0)/2);
  const key=p=>p.slice(0,2).join(',');
  const [east]=rings('Kazakhstan','asia'),[west]=rings('Kazakhstan','europe');
  const eastPoints=new Map(east.map(p=>[key(p),p]));
  const river=west.filter(p=>eastPoints.has(key(p)));
  if(river.length<3)throw Error('Missing shared Ural boundary');
  // The solver flattens the river into a narrow horizontal zigzag. Use a monotone
  // downstream parameter and retain broad bends, anchoring the border and mouth.
  const start=river[0],end=river.at(-1);
  const length=[0];
  for(let i=1;i<river.length;i++){
    const a=river[i-1],b=river[i];
    length.push(length[i-1]+Math.hypot((b[0]-a[0])*.65,b[1]-a[1]));
  }
  for(let i=1;i<river.length-1;i++){
    const t=length[i]/length.at(-1);
    const x=end[2]+(start[2]-end[2])*(1-t)**6-.12*Math.sin(Math.PI*t)+.038*Math.sin(4*Math.PI*t);
    const y=start[3]+(end[3]-start[3])*t;
    for(const p of [river[i],eastPoints.get(key(river[i]))]){
      p[2]=round(x);p[3]=round(y);
    }
  }
  // Recover Novaya Zemlya's width with a local affine projection. Rescale the
  // transverse axis to conserve each island's area in the solver's Mercator plane.
  for(const ring of rings('Russia','europe')){
    // Keep the Franz Josef Land group north of the widened archipelago.
    if(ring.every(([x,y])=>x>35&&x<67&&y>79)){
      for(const p of ring)p[3]=round(lat(merc(p[3])+1.25));
      continue;
    }
    const north=ring.some(([x,y])=>x>67&&x<69&&y>76&&y<77.1);
    const south=ring.some(([x,y])=>x>51&&x<52&&y>71.5&&y<72.5);
    if(!north&&!south)continue;
    const local=ring.map(([x,y])=>north
      ? [.37*(x-54)+.54*(y-73.3),y-75-.22*(x-60)]
      : [.38*(x-54)+.9*(y-72),y-72]);
    const scale=area(ring.map(p=>[p[2],merc(p[3])]))/area(local);
    ring.forEach((p,i)=>{
      const [u,v]=local[i];
      p[2]=round((north?41.35:38.15)+u);
      p[3]=round(lat(merc(north?45.36:44.94)+(north ? .33 : .20)*u+scale*v));
    });
  }
}
