import fs from 'node:fs/promises';import path from 'node:path';
const base=path.resolve(process.argv[2]||'public/geoweb-issues'),data=JSON.parse(await fs.readFile(path.join(base,'articles.json'),'utf8'));
const categories=['climate','forest','water','poverty','peace','rights','health'],errors=[],ids=new Set(),urls=new Set();
for(const article of data.articles){
 const fail=message=>errors.push({id:article.id,message});
 if(ids.has(article.id))fail('duplicate article id');ids.add(article.id);
 if(urls.has(article.sourceUrl))fail('duplicate article source');urls.add(article.sourceUrl);
 if(!categories.includes(article.category))fail('unknown category');
 if(!article.date?.startsWith('2026-')||article.date>'2026-12-02')fail('not an eligible 2026 publication');
 if(!article.body?.length||!article.summary||!article.publisher)fail('article content missing');
 if(!article.coordinates?.every(Number.isFinite))fail('invalid coordinates');
 const photos=article.photos?.filter(photo=>photo.usable)||[];
 if(photos.length!==5)fail(`usable photos ${photos.length}/5`);
 if(new Set(photos.map(p=>p.sourceUrl||p.imageUrl)).size<5)fail('fewer than five distinct photo sources');
 for(const photo of photos)if(!photo.sourceUrl||!/^https:\/\/|^\/geoweb-issues\/photos\//.test(photo.imageUrl||'')||!photo.author||!photo.license)fail('photo source or attribution missing');
 if(article.infographics?.length!==5)fail(`infographics ${article.infographics?.length||0}/5`);
 for(const graphic of article.infographics||[])if(!graphic.sourceUrls?.length||!graphic.referencePeriod||!graphic.data)fail('infographic data or provenance missing');
}
if(data.articles.length!==100)errors.push({message:`articles ${data.articles.length}/100`});
const countries={};for(const article of data.articles){if(!/^[A-Z]{2}$/.test(article.countryCode||''))errors.push({id:article.id,message:'canonical affected-country code missing'});else countries[article.countryCode]=(countries[article.countryCode]||0)+1;}
for(const [country,count]of Object.entries(countries))if(count>2)errors.push({country,message:`country concentration ${count}/2`});
if(Object.keys(countries).length<50)errors.push({message:`country coverage ${Object.keys(countries).length}/50`});
const report={passed:errors.length===0,articles:data.articles.length,expected:100,checkedAt:new Date().toISOString(),errors};console.log(JSON.stringify(report,null,2));if(errors.length)process.exitCode=1;
