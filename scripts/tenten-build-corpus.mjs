import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath}from'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const files={korean:'general',english:'english',국어:'korean-subject',수학:'math',과학:'science',사회:'social'};
export const levels=['easy','med','hard','challenge'];
export function validateRecords(records,subject,{standardCodes}={}){
 if(!Array.isArray(records))throw Error(subject+': records must be an array');
 const answers=new Set(),ids=new Set();
 for(const w of records){
  if(typeof w.a!=='string'||w.a!==w.a.normalize('NFC')||!(subject==='english'?/^[A-Z]{2,5}$/:/^[가-힣]{2,5}$/).test(w.a))throw Error(subject+': invalid answer '+w.a);
  if(answers.has(w.a))throw Error(subject+': duplicate answer '+w.a);answers.add(w.a);
  if(typeof w.id!=='string'||!w.id||ids.has(w.id))throw Error(subject+': missing/duplicate record id '+w.a);ids.add(w.id);
  if(typeof w.q!=='string'||w.q.trim().length<4||w.q!==w.q.trim())throw Error(subject+': missing clue '+w.a);
  const escaped=w.a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  if(subject==='english'?new RegExp('\\b'+escaped+'\\b','i').test(w.q):w.q.includes(w.a))throw Error(subject+': answer disclosed in clue '+w.a);
  if(!levels.includes(w.level)||!['초1-2','초3-6','중','고'].includes(w.gradeBand)||w.subject!==subject)throw Error(subject+': missing classification '+w.a);
  if(!Array.isArray(w.semesters)||!['[1]','[2]','[1,2]'].includes(JSON.stringify(w.semesters)))throw Error(subject+': invalid semester '+w.a);
  if(!w.source?.url?.startsWith('https://')||!w.source?.title||!w.source?.license)throw Error(subject+': missing source/license '+w.a);
  if(!w.review?.meaning||!w.review?.difficulty)throw Error(subject+': missing review metadata '+w.a);
  if(!['korean','english'].includes(subject)){
   const c=w.curriculum;if(c?.version!=='2022'||!c.domain||!['direct','supporting'].includes(c.alignment)||!c.evidenceUrl?.startsWith('https://')||!c.semesterBasis||!Array.isArray(c.standardCodes)||!c.standardCodes.length)throw Error(subject+': missing curriculum evidence '+w.a);
   if(standardCodes&&c.standardCodes.some(code=>!standardCodes.has(code.replace(/^\[|\]$/g,''))))throw Error(subject+': unrecognized curriculum code '+w.a+' '+c.standardCodes.join(','));
  }
 }
 return true;
}
export function compileCorpus(catalog){
 const runtime={},summary={version:'20261211',subjects:{},allUnique:0};const all=new Set();
 for(const[subject,records]of Object.entries(catalog)){
  validateRecords(records,subject);runtime[subject]=records.map(w=>({id:w.id,a:w.a,q:w.q,level:w.level,gradeBand:w.gradeBand,semesters:w.semesters}));
  records.forEach(w=>all.add(w.a));
  summary.subjects[subject]={unique:records.length,levels:Object.fromEntries(levels.map(level=>[level,records.filter(w=>w.level===level).length])),semesters:{1:records.filter(w=>w.semesters.includes(1)).length,2:records.filter(w=>w.semesters.includes(2)).length,common:records.filter(w=>w.semesters.length===2).length},alignment:!['korean','english'].includes(subject)?{direct:records.filter(w=>w.curriculum.alignment==='direct').length,supporting:records.filter(w=>w.curriculum.alignment==='supporting').length}:undefined};
 }
 summary.allUnique=all.size;return{runtime,summary};
}
export function build(){
 const dir=path.join(root,'public/tentencross/lexicon'),catalog={};
 const standards=JSON.parse(fs.readFileSync(path.join(dir,'curriculum-standards-index.json'),'utf8'));
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'test/fixtures/tenten-answers-before-20261209.json'),'utf8'));
 for(const[subject,name]of Object.entries(files)){catalog[subject]=JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));validateRecords(catalog[subject],subject,{standardCodes:standards[subject]?new Set(standards[subject].standardCodes):undefined});const added=new Set(catalog[subject].map(w=>w.a).filter(a=>!baseline[subject].includes(a)));if(added.size<1000)throw Error(subject+': only '+added.size+' genuinely new answers; need1000');}
 const{runtime,summary}=compileCorpus(catalog);
 const general=JSON.parse(fs.readFileSync(path.join(dir,'provenance-general.json'),'utf8'));
 const wordnet=general.sources.find(source=>source.id==='wordnet-3.0');
 const attributions={version:'20261211',scope:'Vocabulary data and adapted clues; separate from the game code, interface and character artwork.',sources:general.sources,
  recordFiles:Object.fromEntries(Object.entries(files).map(([subject,name])=>[subject,{url:'https://parcyun.github.io/tentencross/lexicon/'+name+'.json',fields:'Per-word source, selected meaning, school difficulty, semester and curriculum evidence where applicable.'}])),
  expansion:general.expansion20261211,
  provenanceFiles:['expansion-20261211.json','provenance-general.json','curriculum-humanities/provenance-humanities.json','provenance-stem.json'].map(file=>'https://parcyun.github.io/tentencross/lexicon/'+file),
  koreanDictionary:{attribution:'국립국어원 한국어기초사전·표준국어대사전. 표제어와 한 뜻을 선택하고 일부 표현을 게임용으로 다듬었으며 학습 분류를 추가했습니다. 사진·음성·영상·용례는 사용하지 않았습니다.',license:'CC BY-SA 2.0 KR',licenseUrl:'https://creativecommons.org/licenses/by-sa/2.0/kr/',appliesTo:'Korean dictionary extracts and their adaptations in source JSON and generated word data. Redistribute these adaptations under the same license.',policyUrls:['https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo','https://www.korean.go.kr/front/page/pageView.do?page_id=P000508']},
  classification:{meaning:'Dictionary source and subject-specific meaning linked. New 20261211 meanings are automatically dictionary-matched with separate model sample checks; not a claim of complete human review or Ministry approval.',difficulty:'Editorial school difficulty; new general/English extension uses explicit editorial rules and does not claim teacher/student validation. Dictionary foreign-learner level is not a Korean school grade. Science/social studies begin from Grade3; easy is a difficulty tier within the actual grade band.',curriculum:'2022 revised curriculum standards, separating direct concepts from supporting reading/inquiry/problem-solving vocabulary.',semester:'Exact EBS 2022 revised textbook-course keyword evidence where available; remaining or shared words appear in both semesters. Publishers and grades differ; this is not a nationwide fixed semester allocation.'}};
 fs.writeFileSync(path.join(dir,'attributions.json'),JSON.stringify(attributions,null,2)+'\n');
 const notice='/* Vocabulary data: Korean dictionary extracts/adaptations © 국립국어원, CC BY-SA 2.0 KR https://creativecommons.org/licenses/by-sa/2.0/kr/ .\nSelected headwords/senses, adapted clues and educational classifications by parcyun studio.\nPrinceton WordNet 3.0 license and disclaimer:\n'+wordnet.fullLicenseText.replace(/[ \t]+$/gm,'')+'\n*/\n';
 for(const [subject,words]of Object.entries(catalog))summary.subjects[subject].added=words.filter(w=>!baseline[subject].includes(w.a)).length;
 const generated=notice+'// Generated vocabulary data; source attributions and licenses are in ./lexicon/attributions.json.\n// Edit the attributed source records, then run scripts/tenten-build-corpus.mjs.\nexport const catalog='+JSON.stringify(runtime)+';\n';
 for(const target of ['public/tentencross','server/tenten-cross']){
  fs.mkdirSync(path.join(root,target,'lexicon'),{recursive:true});
  fs.writeFileSync(path.join(root,target,'word-bank.generated.js'),generated);
  fs.writeFileSync(path.join(root,target,'lexicon/summary.json'),JSON.stringify(summary,null,2)+'\n');
  fs.writeFileSync(path.join(root,target,'lexicon/attributions.json'),JSON.stringify(attributions,null,2)+'\n');
 }
 return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(build(),null,2));
