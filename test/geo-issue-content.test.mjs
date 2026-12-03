import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('published issues retain complete local media and editorial provenance',async()=>{
 const data=JSON.parse(await fs.readFile('public/geoweb-issues/articles.json','utf8'));
 const audit=JSON.parse(await fs.readFile('docs/research/2026-12-03-geoweb-issues-editing.json','utf8'));
 assert.equal(data.articles.length,100);
 assert.equal(new Set(data.articles.map(x=>x.id)).size,100);
 assert(audit.revisedBodyCharacters/audit.originalBodyCharacters>=1.5);
 for(const field of ['originalSourcesAndDatesUnchanged','numbersInArticleBodiesUnchanged','infographicSourceCreditsUnchanged'])assert.equal(audit[field],true);
 for(const article of data.articles){
  assert.equal(article.body.length,4,article.id);
  assert.equal(article.photos.length,5,article.id);
  assert.equal(article.infographics.length,5,article.id);
  assert.match(article.sourceUrl,/^https:\/\//);
  assert(!/학교학교|중·고등학교도.*영양|돌아가기민/.test(JSON.stringify(article)),article.id);
  for(const graphic of article.infographics){
   assert.match(graphic.imageUrl,/^\/geoweb-issues\/.*\.svg\?v=[a-f0-9]{12}$/);
   const svg=await fs.readFile('public'+graphic.imageUrl.split('?')[0],'utf8');
   assert(svg.includes('Designed by parcyun studio'));
  }
 }
});
