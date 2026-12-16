// Turkish Straits, Ural River (Natural Earth 10m rivers), Novaya Zemlya and nearby Yamal.
// Check both the fallback map and the source coordinates used by the morph renderer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {geoContains} from 'd3-geo';
import {populationContains} from '../src/components/globePopulation.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const packed=JSON.parse(read('src/components/globePacked.json'));
function features(file){
  const url='/lab-data/'+file+'.json';
  const json=read('public'+url);
  assert.deepEqual(gunzipSync(read('public'+packed[url])),json);
  return JSON.parse(json).features;
}
const world=features('world'), morph=features('geoweb-population-cartogram');
for(const [name,continent,x,y] of [
  ['Turkey','asia',26.5,38.35],['Turkey','asia',26.4,39.8],
  ['Turkey','europe',28,41.5],['Turkey','asia',29.2,41.1],
  ['Kazakhstan','europe',51.5,49],['Kazakhstan','asia',51.9,49],
  ['Kazakhstan','asia',52.5,50],['Kazakhstan','asia',57,51.05],
  ['Kazakhstan','asia',51.2,44.5],['Russia','europe',68,76.7],
  ['Russia','europe',60,75],['Russia','asia',68,71]
]){
  const expected=[[name,continent]];
  const ids=f=>[f.properties.n,f.properties.c];
  assert.deepEqual(world.filter(f=>geoContains(f,[x,y])).map(ids),expected);
  assert.deepEqual(morph.filter(f=>populationContains(f,[x,y],0)).map(ids),expected);
}
console.log('Eurasia map and morph source checks passed');
