import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {geoEquirectangular,geoPath} from 'd3-geo';import sharp from 'sharp';
const root=new URL('../',import.meta.url),data=await readFile(new URL('public/lab-data/world.json',root));
const colors={asia:'#F2683C',europe:'#5AA9E6',africa:'#F4C145',oceania:'#3FC79A',na:'#C879E0',sa:'#86D957',ant:'#3A3F49'};
const revision=createHash('sha256').update(data).update(JSON.stringify(colors)).update('4096-v1').digest('hex').slice(0,12),world=JSON.parse(data),groups=new Map();for(const feature of world.features){const key=feature.properties.c;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(feature);}
const path=geoPath(geoEquirectangular().scale(4096/(2*Math.PI)).translate([2048,1024]));await mkdir(new URL('public/lab-data/base/',root),{recursive:true});
const manifest={};for(const night of [false,true]){const shapes=[...groups].map(([key,features])=>{const color=colors[key]||'#888',rgb=Number.parseInt(color.slice(1),16),fill=night?`rgb(${[rgb>>16,(rgb>>8)&255,rgb&255].map(v=>Math.round(v*.4)).join(',')})`:color;return `<path d="${features.map(f=>path(f)).join('')}" fill="${fill}" stroke="${night?'rgba(255,255,255,0.06)':'#04060B'}" stroke-width="0.5"/>`;}).join('');const name=`world-${night?'night':'day'}-${revision}.webp`;await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="4096" height="2048">${shapes}</svg>`)).webp({lossless:true,effort:6}).toFile(new URL('public/lab-data/base/'+name,root).pathname);manifest[night?'night':'day']='/lab-data/base/'+name;}
await writeFile(new URL('src/components/globeBaseAssets.json',root),JSON.stringify(manifest,null,2)+'\n');console.log('Prepared 4096px GeoWeb day/night map textures:',revision);

import {gzipSync} from 'node:zlib';
const packed={};
for(const file of ['world.json','oceans.json','oceans-fill.json','geoweb-landforms.json','geoweb-population-cartogram.json','geoweb-population-density-regions.png','geoweb-climate-1991-2020.png']){
  const input=await readFile(new URL('public/lab-data/'+file,root));
  const json=file.endsWith('.json');
  const output=json?gzipSync(input,{level:9}):await sharp(input).webp({lossless:true}).toBuffer();
  if(output.length>=input.length)continue;
  const hash=createHash('sha256').update(output).digest('hex').slice(0,12);
  const url='/lab-data/base/'+file.split('.')[0]+'-'+hash+(json?'.bin':'.webp');
  await writeFile(new URL('public'+url,root),output);
  packed['/lab-data/'+file]=url;
  console.log(file,input.length,output.length);
}
await writeFile(new URL('src/components/globePacked.json',root),JSON.stringify(packed,null,2)+'\n');
