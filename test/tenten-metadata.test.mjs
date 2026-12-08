import test from 'node:test';
import assert from 'node:assert/strict';
import{readFileSync,existsSync}from'node:fs';
import sharp from'sharp';
import{fileURLToPath}from'node:url';
const html=readFileSync(new URL('../public/tentencross/index.html',import.meta.url),'utf8');
const canonical='https://parcyun.github.io/tentencross/';
const image='https://parcyun.github.io/images/og/tentencross-20261208.png';
const tag=(key,attr='property')=>[...html.matchAll(new RegExp(`<meta ${attr}="${key}" content="([^"]+)"`,'g'))].map(m=>m[1]);
test('TenTen has one canonical URL and the same shared studio favicon as Spell Drill',()=>{
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
 assert.match(html,/<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg">/);
 assert.ok(existsSync(new URL('../public/favicon.svg',import.meta.url)));assert.deepEqual(tag('robots','name'),['index,follow,max-image-preview:large']);assert.equal(tag('description','name').length,1);
});
test('OG and Twitter share the correct branded large image and valid WebApplication JSON-LD',()=>{
 assert.deepEqual(tag('og:url'),[canonical]);assert.deepEqual(tag('og:image'),[image]);assert.deepEqual(tag('og:image:width'),['1200']);assert.deepEqual(tag('og:image:height'),['630']);assert.deepEqual(tag('twitter:card','name'),['summary_large_image']);assert.deepEqual(tag('twitter:image','name'),[image]);assert.ok(tag('og:image:alt')[0].includes('TenTen Cross'));
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);assert.equal(data['@type'],'WebApplication');assert.equal(data.url,canonical);assert.equal(data.isAccessibleForFree,true);assert.equal(data.image,image);assert.equal(data.offers.price,'0');assert.deepEqual(data.inLanguage,['ko','en']);assert.equal(data.subjectOf.url,'https://parcyun.github.io/dexterity/guidebook/tenten-cross/');assert.ok(!('aggregateRating'in data));
});
test('the share card is an actual 1200×630 PNG and both public routes appear once in sitemap',async()=>{
 const meta=await sharp(fileURLToPath(new URL('../public/images/og/tentencross-20261208.png',import.meta.url))).metadata();assert.equal(meta.format,'png');assert.equal(meta.width,1200);assert.equal(meta.height,630);
 const sitemap=readFileSync(new URL('../public/sitemap.xml',import.meta.url),'utf8');for(const url of[canonical,'https://parcyun.github.io/dexterity/guidebook/tenten-cross/'])assert.equal(sitemap.split(`<loc>${url}</loc>`).length-1,1);
});
