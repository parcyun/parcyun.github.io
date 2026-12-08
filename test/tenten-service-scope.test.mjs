import assert from 'node:assert/strict';
import test from 'node:test';
import{readFileSync}from'node:fs';
import'../public/service-context.js';
const context=globalThis.PSServiceContext;
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('TenTen aliases have their own reviews and feedback identity',()=>{
 for(const path of['/tentencross/','/tenten-cross/']){
  assert.equal(context.resolveServiceKey(path,''),'tentencross');
  assert.equal(context.resolveViewServiceKey(path,''),'tentencross');
  assert.equal(context.resolveSubmissionServiceKey(path,''),'tentencross');
 }
 assert.equal(context.resolveServiceKey('/atlas-gears/',''),'atlas-gears');
 assert.equal(context.resolveServiceKey('/tentencross-copy/',''),'other');
});
test('review filtering preserves the original submission service',()=>{
 const query='?service=all&source=tentencross';
 assert.equal(context.resolveViewServiceKey('/reviews/',query),'all');
 assert.equal(context.resolveSubmissionServiceKey('/reviews/',query),'tentencross');
 assert.equal(context.sourcePathForFeedback('/reviews/',query),'/reviews/?service=all&source=tentencross');
 assert.match(read('public/reviews.js'),/next\.searchParams\.set\('source', submissionServiceKey\)/);
 assert.match(read('src/pages/reviews.astro'),/<option value="tentencross">TenTen Cross<\/option>/);
});
test('static and direct server hosts explicitly classify submissions as TenTen',()=>{
 for(const dir of['public/tentencross','server/tenten-cross'])assert.match(read(dir+'/index.html'),/data-service-path="\/tentencross\/" data-site-url="https:\/\/parcyun.github.io"/);
 for(const path of['public/reviews.js','public/feedback-board.js','server/tenten-cross/feedback-board.js'])assert.match(read(path),/tentencross: 'TenTen Cross'/);
 const script=read('server/tenten-cross/service-context.js');const local={};new Function('window','globalThis',script)(local,local);assert.equal(local.PSServiceContext.resolveSubmissionServiceKey('/tentencross/',''),'tentencross');
});
