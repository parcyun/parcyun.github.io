import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/game-account.js',import.meta.url),'utf8');
const implementation=source.match(/window\.psGameCommentIdentity=\(\)=>\{([\s\S]*?)\n\};/)[1];
const read=(accountReady,user,profile,local)=>new Function('accountReady','user','profile','localProfiles',implementation)(accountReady,user,profile,{current:()=>local});
test('rejects unauthenticated and anonymous sessions without a browser profile',()=>{assert.equal(read(true,null,{},null),null);assert.equal(read(true,{isAnonymous:true},{},null),null);assert.equal(read(false,{uid:'u',isAnonymous:false},{},null),null);});
test('accepts a browser profile or a registered account with the current display name',()=>{assert.deepEqual(read(true,null,{}, {version:'v',nickname:'탐험가'}),{kind:'browser',id:'v',name:'탐험가',photo:'',school:''});assert.deepEqual(read(true,{uid:'u',isAnonymous:false,displayName:'old'},{nickname:'새별명'},null),{kind:'google',id:'u',name:'새별명',photo:'',school:''});});
