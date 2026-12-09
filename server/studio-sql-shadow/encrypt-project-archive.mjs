// AES-GCM envelope for the decommission archive. The key is managed outside this file.
import { open, stat } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Writable } from 'node:stream';
import assert from 'node:assert/strict';

const [action,path]=process.argv.slice(2);
assert.match(path,/^\/Users\/parcyun\/Downloads\/Codex\/studio-decommission\.[a-zA-Z0-9]+\/(project\.pgdump|identity\.json)\.aesgcm$/);
const raw=process.env.STUDIO_ARCHIVE_KEY || '';
assert.match(raw,/^[0-9a-f]{64}$/);
const key=Buffer.from(raw,'hex');
const magic=Buffer.from('PSCDB01\n');
if(action==='encrypt'){
  const nonce=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,nonce);
  cipher.setAAD(magic);
  const fd=await open(path,'wx',0o600);
  try { await fd.write(Buffer.concat([magic,nonce])); } finally { await fd.close(); }
  await pipeline(process.stdin,cipher,createWriteStream(path,{flags:'a',mode:0o600}));
  const tagFd=await open(path,'a');
  try { await tagFd.write(cipher.getAuthTag());await tagFd.sync(); } finally { await tagFd.close(); }
} else if(action==='verify'||action==='inspect'){
  const size=(await stat(path)).size;
  assert(size>magic.length+12+16);
  const fd=await open(path,'r');
  const prefix=Buffer.alloc(magic.length+12), tag=Buffer.alloc(16);
  try { await fd.read(prefix,0,prefix.length,0);await fd.read(tag,0,16,size-16); } finally { await fd.close(); }
  assert(prefix.subarray(0,magic.length).equals(magic));
  const decipher=createDecipheriv('aes-256-gcm',key,prefix.subarray(magic.length));
  decipher.setAAD(magic);decipher.setAuthTag(tag);
  const sink=action==='inspect'?process.stdout:new Writable({write(_chunk,_encoding,cb){cb();}});
  await pipeline(createReadStream(path,{start:prefix.length,end:size-17}),decipher,sink);
  if(action==='verify')console.log('Authenticated archive verified');
} else throw Error('Expected encrypt, verify, or inspect');
