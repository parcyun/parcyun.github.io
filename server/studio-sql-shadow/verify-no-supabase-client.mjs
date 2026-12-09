// Gate for provider removal, not a repository-wide ban on migration references.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const activeFiles=execFileSync('git',['ls-files','-z','src','public','server/tenten-cross'],{encoding:'utf8'})
  .split('\0').filter(path=>/\.(?:js|mjs|jsx|ts|tsx|astro|html|json)$/.test(path));
const refs=activeFiles.filter(path=>{
  const source=readFileSync(path,'utf8');
  return /myeouecgpjxcddemexcg|https:\/\/[a-z0-9]+\.supabase\.co/i.test(source);
});
for(const path of refs)console.log(path);
console.log('Provider-dependent serving files:',refs.length);
if(refs.length)process.exitCode=1;
