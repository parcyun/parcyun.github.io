import * as THREE from 'three';
import {populationPoint,densifyPopulation,populationVertexKey} from './globePopulation.js';
const D2R=Math.PI/180;
function lonLatToVec3(lon,lat,r){const u=(lon+180)/360,v=(90-lat)/180,th=u*2*Math.PI,ph=v*Math.PI;return new THREE.Vector3(-Math.cos(th)*Math.sin(ph),Math.cos(ph),Math.sin(th)*Math.sin(ph)).multiplyScalar(r);}
// Keep exactly the original tessellation and colours; only its execution moves off the UI thread.
export function buildGlobeGeometry(world,renderWorld,CONT,maxStep=2){
THREE.ColorManagement.enabled=false;
const countryIndices=new Map([...new Set(world.features.map(f=>f.properties.n))].map((name,i)=>[name,i+1]));
      const buildBorderArrays=(maxStep)=>{const pos=[],geo=[],geoB=[],popGeo=[],popGeoB=[],countryIndex=[];let featureId=0;const addRing=(ring)=>{for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];if(Math.abs(a[0]-b[0])>180)continue;
          const n=Math.max(1,Math.ceil(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))/maxStep)); // 원본 정점 간격이 넓은 구간(사막 한가운데 직선 국경 등) 세분 — 딥줌에서 직선 각짐(저해상도) 방지
          let pa=a;for(let j=1;j<=n;j++){const pb=j===n?b:a.map((v,k)=>v+(b[k]-v)*j/n);
            const va=lonLatToVec3(pa[0],pa[1],1.0045),vb=lonLatToVec3(pb[0],pb[1],1.0045);pos.push(va.x,va.y,va.z,vb.x,vb.y,vb.z);geo.push(pa[0],pa[1],pb[0],pb[1]);geoB.push(pb[0],pb[1],pa[0],pa[1]);countryIndex.push(featureId,featureId);popGeo.push(...populationPoint(pa),...populationPoint(pb));popGeoB.push(...populationPoint(pb),...populationPoint(pa));pa=pb;}
        }}; // aGeoB=짝 끝점 → seam 걸친 세그먼트 셰이더 붕괴(러시아·피지 등 lon180 횡단 스미어 방지)
        for(const f of renderWorld.features){featureId=countryIndices.get(f.properties.n);const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;for(const poly of polys)for(const ring of poly)addRing(ring);}
        return {pos,geo,geoB,popGeo,popGeoB,countryIndex};};
      const buildFillArrays=(maxStep)=>{const aGeo=[],aCol=[],aTri=[],aTriLat=[],popGeo=[],popTri=[],popTriLat=[],populationKnown=[],countryIndex=[],tmp=new THREE.Color();
        for(const f of renderWorld.features){const col=(CONT[f.properties.c]||{}).color||'#888';tmp.set(col);
          const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
          for(const poly of polys){const outer0=poly[0];if(!outer0||outer0.length<4)continue;
            let mn=180,mx=-180;for(const p of outer0){if(p[0]<mn)mn=p[0];if(p[0]>mx)mx=p[0];}
            if(mx-mn>180&&!outer0.some(p=>Math.abs(p[1])===90))continue; // 반자오선 횡단 폴리곤 스킵(삼각분할 왜곡 방지 — 딥줌에선 텍스처 폴백)
            const outer=densifyPopulation(outer0,maxStep),targets=new Map(outer.map(p=>[populationVertexKey(p[0],p[1]),populationPoint(p)]));
            const shape=new THREE.Shape(outer.map(p=>new THREE.Vector2(p[0],p[1])));
            for(let h=1;h<poly.length;h++){const r0=poly[h];if(r0&&r0.length>=4){const r=densifyPopulation(r0,maxStep);for(const p of r)targets.set(populationVertexKey(p[0],p[1]),populationPoint(p));shape.holes.push(new THREE.Path(r.map(p=>new THREE.Vector2(p[0],p[1]))));}}
            let sg;try{sg=new THREE.ShapeGeometry(shape);}catch(e){continue;}
            let ps=sg.attributes.position.array,ix=sg.index?sg.index.array:null;if(!ix){sg.dispose();continue;}
            if(f.properties.n==='Russia'){
              // Long interior diagonals can cut across the Arctic after projection.
              // Bisect shared edges identically and interpolate the cartogram with them.
              ps=Array.from(ps);
              const indices=[],limit=Math.max(1.5,maxStep*2);
              const point=i=>targets.get(populationVertexKey(ps[3*i],ps[3*i+1]))||[ps[3*i],ps[3*i+1]];
              const span=(a,b)=>Math.max(Math.abs(ps[3*a]-ps[3*b]),Math.abs(ps[3*a+1]-ps[3*b+1]));
              function split(a,b,c){
                const ab=span(a,b),bc=span(b,c),ca=span(c,a);
                if(Math.max(ab,bc,ca)<=limit){indices.push(a,b,c);return;}
                if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
                else if(ca>ab)[a,b,c]=[c,a,b];
                const x=(ps[3*a]+ps[3*b])/2,y=(ps[3*a+1]+ps[3*b+1])/2,m=ps.length/3;
                const pa=point(a),pb=point(b);
                ps.push(x,y,0);
                targets.set(populationVertexKey(x,y),[(pa[0]+pb[0])/2,(pa[1]+pb[1])/2]);
                split(a,m,c);split(m,b,c);
              }
              for(let j=0;j<ix.length;j+=3)split(ix[j],ix[j+1],ix[j+2]);
              ix=indices;
            }
            for(let i=0;i<ix.length;i+=3){const i0=ix[i],i1=ix[i+1],i2=ix[i+2],l0=ps[i0*3]*D2R,l1=ps[i1*3]*D2R,l2=ps[i2*3]*D2R; // aTriLon=삼각형 세 꼭짓점 경도(rad, 세 정점 동일) → straddle 붕괴
              const a0=ps[i0*3+1]*D2R,a1=ps[i1*3+1]*D2R,a2=ps[i2*3+1]*D2R; // aTriLat=세 꼭짓점 위도(rad) → 렌즈 대척점 사전 붕괴(#4)
              const pt=[i0,i1,i2].map(vi=>targets.get(populationVertexKey(ps[vi*3],ps[vi*3+1]))||[ps[vi*3],ps[vi*3+1]]);
              let pi=0;for(const vi of [i0,i1,i2]){countryIndex.push(countryIndices.get(f.properties.n));populationKnown.push(f.properties.population===null?0:1);popGeo.push(...pt[pi++]);popTri.push(...pt.map(p=>p[0]*D2R));popTriLat.push(...pt.map(p=>p[1]*D2R));aGeo.push(ps[vi*3],ps[vi*3+1]);aCol.push(tmp.r,tmp.g,tmp.b);aTri.push(l0,l1,l2);aTriLat.push(a0,a1,a2);}}
            sg.dispose();}}
        const pos=new Float32Array(aGeo.length/2*3);for(let i=0;i<aGeo.length/2;i++){const v=lonLatToVec3(aGeo[i*2],aGeo[i*2+1],1);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;}
        return {aGeo,aCol,aTri,aTriLat,pos,popGeo,popTri,popTriLat,populationKnown,countryIndex};};

return {border:Object.fromEntries(Object.entries(buildBorderArrays(maxStep)).map(([key,value])=>[key,new Float32Array(value)])),fill:Object.fromEntries(Object.entries(buildFillArrays(maxStep)).map(([key,value])=>[key,new Float32Array(value)]))};
}
