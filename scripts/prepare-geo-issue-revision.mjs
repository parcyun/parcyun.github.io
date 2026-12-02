import fs from 'node:fs/promises';import path from 'node:path';
import {createHash} from 'node:crypto';
const base=path.resolve(process.argv.slice(2).find(argument=>!argument.startsWith('--'))||'../../geo-world-issues/revision-100');const regions={'africa-mena':35,'asia-oceania':35,'europe-americas':30};
const read=async file=>{try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(error){if(error.code==='ENOENT')return {};throw error;}};
const articles=[],finalGraphicArticles=[],issues=[],seenIds=new Set(),seenSources=new Set(),countryCounts={};
for(const [region,expected]of Object.entries(regions)){
 const data=await read(path.join(base,region,'articles.json'));if(data.articles?.length!==expected)issues.push({region,message:`cards ${data.articles?.length||0}/${expected}`});
 const graphics=await read(path.join(base,region,'final-manifest.json'));
 finalGraphicArticles.push(...graphics.articles||[]);
 const graphicArticles=new Map((graphics.articles||[]).map(entry=>[entry.articleId,entry.graphics]));
 for(const entry of graphics.articles||[])if(!(data.articles||[]).some(article=>article.id===entry.articleId))issues.push({id:entry.articleId,message:'retired or unknown infographic article'});
 for(const article of data.articles||[]){
  articles.push(article);const fail=message=>issues.push({id:article.id,message});
  if(seenIds.has(article.id))fail('duplicate id');seenIds.add(article.id);if(seenSources.has(article.sourceUrl))fail('duplicate original article');seenSources.add(article.sourceUrl);
  if(!/^[A-Z]{2}$/.test(article.countryCode||''))fail('canonical countryCode missing');else countryCounts[article.countryCode]=(countryCounts[article.countryCode]||0)+1;
  if(!/^2026-\d\d-\d\d$/.test(article.date||'')||article.date>'2026-12-02')fail('eligible publication date missing');
  if(article.body?.length!==4)fail('four complete student paragraphs required');
  if(!article.globalIssueRationale||!article.curriculumAlignment)fail('global issue/curriculum reasoning missing');
  if(!article.sourceEvidence)fail('original source evidence missing');
  const review=article.editorialReview||{};
  for(const field of ['globalCriteria','fullTextVerified','usedDataVerified','noRoutineLocalIssue','photosVerified','countryLocationVerified'])if(review[field]!==true)fail(`review pending: ${field}`);
  if(article.photos?.length!==5)fail(`photos ${article.photos?.length||0}/5`);
  if(article.photos?.some(p=>p.usable!==true||p.contextVerified!==true))fail('photo rights/visual/new-context approval pending');
  if(new Set((article.photos||[]).map(p=>p.sourceUrl||p.pageUrl)).size!==5)fail('five distinct photograph sources required');
  const photoHashes=new Set();
  for(const photo of article.photos||[]){
   if(!photo.author||!photo.license||!photo.licenseUrl||!photo.caption||photo.visualVerified!==true)fail('photo attribution, caption or visual review missing');
   if(!photo.cachedFile){fail('photo local cache missing');continue;}
   try{
    const bytes=await fs.readFile(photo.cachedFile);
    if(bytes.length<1024)fail(`photo cache too small: ${photo.cachedFile}`);
    const hash=createHash('sha256').update(bytes).digest('hex');
    if(photoHashes.has(hash))fail('same photograph bytes repeated inside card');
    photoHashes.add(hash);
   }catch{fail(`photo cache unreadable: ${photo.cachedFile}`);}
  }
  const figures=graphicArticles.get(article.id)||[];
  if(figures.length!==5)fail(`final infographics ${figures.length}/5`);
  for(const figure of figures){
   if(!figure.title||!figure.description||!figure.referencePeriod||!figure.sourceUrls?.length)fail('infographic source, period or accessible description missing');
   try{
    const svg=await fs.readFile(figure.file,'utf8');
    const title=svg.match(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/)?.[1]?.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
    if(title!==figure.title)fail(`infographic title mismatch: ${figure.file}`);
    if(!/<desc(?:\s[^>]*)?>[\s\S]+?<\/desc>/.test(svg))fail(`infographic description missing: ${figure.file}`);
   }catch{fail(`infographic file unreadable: ${figure.file}`);}
  }
 }
}
for(const [country,count]of Object.entries(countryCounts))if(count>2)issues.push({country,message:`country concentration ${count}/2`});
if(Object.keys(countryCounts).length<50)issues.push({message:`country coverage ${Object.keys(countryCounts).length}/50`});
const report={passed:issues.length===0,articles:articles.length,target:100,countries:Object.keys(countryCounts).length,countryCounts,issues};
await fs.writeFile(path.join(base,'catalog-candidates.json'),JSON.stringify({status:'review-in-progress',articles},null,2));await fs.writeFile(path.join(base,'editorial-audit.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({articles:articles.length,countries:report.countries,pendingChecks:issues.length}));
if(process.argv.includes('--publish')){
 if(issues.length)throw new Error('Editorial gates not met; active catalog unchanged');
 await fs.mkdir(path.join(base,'infographics'),{recursive:true});
 await fs.writeFile(path.join(base,'infographics/manifest.json'),JSON.stringify({status:'regionally-reviewed',articles:finalGraphicArticles},null,2));
 await fs.writeFile(path.join(base,'catalog.json'),JSON.stringify({status:'editorially-reviewed',articles},null,2));
}
