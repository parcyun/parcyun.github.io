import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const base=path.resolve(process.argv[2]||'../../geo-world-issues');
const output=path.resolve('public/geoweb-issues');await fs.mkdir(output,{recursive:true});
const read=async file=>{try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(error){if(error.code==='ENOENT')return {};throw error;}};
const revision=await read(path.join(base,'revision-100/catalog.json'));
const revisionGraphics=await read(path.join(base,'revision-100/infographics/manifest.json'));
const infographics=revision.articles?revisionGraphics:await read(path.join(base,'infographics/manifest.json'));
const photoCache=await read(path.join(base,'photo-cache-manifest.json'));
if(revision.articles){
  if(revision.articles.length!==100||infographics.articles?.length!==100)throw new Error('Final revision requires exactly100 cards and100 infographic groups; legacy graphics cannot substitute');
  const graphicIds=new Set(infographics.articles.map(entry=>entry.articleId));
  if(graphicIds.size!==100)throw new Error('Duplicate infographic article IDs');
  for(const article of revision.articles){
    const figures=infographics.articles.find(entry=>entry.articleId===article.id)?.graphics;
    if(figures?.length!==5||article.photos?.length!==5)throw new Error(`Incomplete final media: ${article.id}`);
    for(const figure of figures)await fs.access(figure.file);
    for(const photo of article.photos){
      const cached=photoCache[photo.imageUrl];
      if(!photo.usable||!photo.contextVerified||!cached?.file)throw new Error(`Unapproved or unoptimized final photo: ${article.id}`);
      await fs.access(cached.file);
    }
  }
}
const exclusions=new Set((await read(path.join(base,'revision-100/editorial-exclusions.json'))).ids||[]);
const legacy=[...(await read(path.join(base,'research-a.json'))).articles||[],...(await read(path.join(base,'research-b.json'))).articles||[]];
const articles=[];
for(const article of revision.articles||legacy){
  if(!revision.articles&&exclusions.has(article.id))continue;
  const date=article.date||article.publishedAt;
  if(!article.id||!/^2026-\d\d-\d\d$/.test(date||'')||date>'2026-12-02'||!article.sourceUrl||!article.body?.length||!article.coordinates?.length)continue;
  const photos=(article.photos||[]).map(photo=>{
    const author=String(photo.author||photo.credit||'').replace(/<[^>]*>/g,'').replaceAll('&amp;','&');
    const sourceUrl=photo.sourceUrl||photo.pageUrl;
    const version=photo.licenseUrl?.match(/\/(?:by|by-sa)\/(\d\.\d)/)?.[1];
    const license=({by:'CC BY', 'by-sa':'CC BY-SA',pdm:'Public domain',cc0:'CC0'}[photo.license]||photo.license?.replace(/^(by(?:-sa)?)\s+(\d)/i,(_,kind,digit)=>`CC ${kind.toUpperCase()} ${digit}`))+(version&&['by','by-sa'].includes(photo.license)?' '+version:'');
    return {imageUrl:photo.imageUrl,thumbnailUrl:photo.thumbnailUrl,sourceUrl,author,license,licenseUrl:photo.licenseUrl,caption:photo.caption,usable:photo.usable===true&&!!author&&author!=='null'&&!!sourceUrl};
  });
  for(const photo of photos){
    const cached=photo.usable&&photoCache[photo.imageUrl];if(!cached)continue;
    const filename=path.basename(cached.file);await fs.mkdir(path.join(output,'photos'),{recursive:true});await fs.copyFile(cached.file,path.join(output,'photos',filename));
    photo.originalImageUrl=photo.imageUrl;photo.imageUrl=photo.thumbnailUrl=`/geoweb-issues/photos/${filename}`;photo.width=cached.width;photo.height=cached.height;
  }
  const graphics=[];
  for(const [index,graphic] of (infographics.articles?.find(item=>item.articleId===article.id)?.graphics||[]).entries()){
    if(!graphic.file||!graphic.sourceUrls?.length)continue;
    const target=path.join(output,article.id,`${index+1}.svg`);await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(graphic.file,target);
    const {title,type,data,sourceUrls,sourceLabel,referencePeriod,note,description}=graphic;
    const version=createHash('sha256').update(await fs.readFile(graphic.file)).digest('hex').slice(0,12);
    graphics.push({title,type,data,sourceUrls,sourceLabel,referencePeriod,note,description,imageUrl:`/geoweb-issues/${article.id}/${index+1}.svg?v=${version}`});
  }
  articles.push({id:article.id,category:article.category,title:article.title,summary:article.summary,body:article.body,date,sourceUrl:article.sourceUrl,publisher:article.publisher,country:article.country,continent:article.continent,coordinates:article.coordinates,coordinateNote:article.coordinateNote,countryCode:article.countryCode,globalIssueRationale:article.globalIssueRationale,curriculumAlignment:article.curriculumAlignment,photos,infographics:graphics});
}
await fs.writeFile(path.join(output,'articles.json'),JSON.stringify({updatedAt:new Date().toISOString(),status:revision.articles?'editorially-reviewed':'research-in-progress',articles},null,2));
const categories=['climate','forest','water','poverty','peace','rights','health'];
const report={articles:articles.length,expected:100,categories:Object.fromEntries(categories.map(category=>[category,articles.filter(a=>a.category===category).length])),completeMediaArticles:articles.filter(a=>a.photos.filter(p=>p.usable).length>=5&&a.infographics.length>=5).length,missing:articles.map(a=>({id:a.id,usablePhotos:a.photos.filter(p=>p.usable).length,infographics:a.infographics.length})).filter(a=>a.usablePhotos<5||a.infographics<5)};
await fs.writeFile(path.join(base,'integration-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
