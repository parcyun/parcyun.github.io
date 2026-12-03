import {createHash} from 'node:crypto';
import {validateIssueComment} from './moderation.mjs';
export const hash=value=>createHash('sha256').update(String(value)).digest('hex');
export function commentIdentity(decoded,input,profile={}){
 const google=decoded.firebase?.sign_in_provider==='google.com';
 if(!google&&decoded.firebase?.sign_in_provider!=='anonymous')throw Object.assign(new Error('Google 로그인이나 브라우저 프로필을 확인해 주세요.'),{status:401});
 if(!google&&(input.kind!=='browser'||!/^[a-f0-9]{32}$/.test(input.id||'')))throw Object.assign(new Error('브라우저 프로필을 만들어 주세요.'),{status:401});
 const source=google?profile:input;
 const name=String(source.nickname||source.name||(google?decoded.name:'')||'').normalize('NFKC').trim();
 if(name.length<2||name.length>20||validateIssueComment(name)||(/dexter|parcyun/i.test(name)&&!(google&&decoded.uid==='HfR0sV3bsBQ98I71IkNlxJ2R70z2')))throw Object.assign(new Error('프로필의 별명을 확인해 주세요.'),{status:400});
 const school=String(source.school||'').trim();if(school.length>60)throw Object.assign(new Error('학교 정보를 확인해 주세요.'),{status:400});
 let photo=String(source.photo||(google?decoded.picture:'')||'');
 const validPhoto=(photo.length<=90000&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(photo))||(photo.length<=2048&&/^https:\/\/(?:[a-z0-9-]+\.)?googleusercontent\.com\//i.test(photo));
 if(!validPhoto)photo='';
 return {actor:hash(decoded.uid+':'+(google?'google':input.id)),account:hash(decoded.uid),author:{name,photo,school,kind:google?'google':'browser'}};
}
export const rankKey=(likes,createdAt)=>String(likes).padStart(10,'0')+':'+String(createdAt).padStart(13,'0');
export const publicComment=(id,data,liked=false)=>({id,text:data.text,author:data.author,createdAt:data.createdAt,likes:data.likes,liked});

export const canDeleteIssueComment=decoded=>decoded?.uid==='HfR0sV3bsBQ98I71IkNlxJ2R70z2'&&decoded.firebase?.sign_in_provider==='google.com';
