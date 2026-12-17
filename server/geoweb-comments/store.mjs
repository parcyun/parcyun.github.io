import {randomBytes} from 'node:crypto';
import {hash,rankKey,publicComment} from './identity.mjs';
export function createCommentStore(db){
 const comments=issue=>db.collection('geowebIssueComments').doc(issue).collection('items');
 return {
  async listAll(){
   const issues=await db.collection('geowebIssueComments').listDocuments();
   const rows=[];
   for(let offset=0;offset<issues.length;offset+=10){
    const pages=await Promise.all(issues.slice(offset,offset+10).map(async issue=>{
     const snap=await comments(issue.id).get();
     return snap.docs.map(doc=>{
      const {author:{name,school},text,likes,createdAt,reviewReason,reviewDismissed}=doc.data();
      return {issue:issue.id,id:doc.id,author:{name,school},text,likes,createdAt,reviewReason,reviewDismissed};
     });
    }));
    rows.push(...pages.flat());
   }
   return rows.sort((a,b)=>b.createdAt-a.createdAt);
  },
  async dismissReview(issue,id){
   try{await comments(issue).doc(id).update({reviewDismissed:true});}
   catch(error){
    if(error.code===5)throw Object.assign(new Error('댓글을 찾지 못했어요.'),{status:404});
    throw error;
   }
  },
  async remove(issue,id){await db.recursiveDelete(comments(issue).doc(id));},
  async visitor(){const token=randomBytes(32).toString('hex');await db.doc('geowebIssueVisitors/'+hash(token)).create({createdAt:Date.now()});return token;},
  async list(issue,{sort='popular',cursor,visitor}={}){let q=comments(issue).orderBy(sort==='newest'?'createdAt':'rankKey','desc');if(cursor){const previous=await comments(issue).doc(cursor).get();if(previous.exists)q=q.startAfter(previous);}const snap=await q.limit(25).get();const likes=visitor&&/^[a-f0-9]{64}$/.test(visitor)&&snap.docs.length?await db.getAll(...snap.docs.map(doc=>doc.ref.collection('likes').doc(hash(visitor)))):[];return {comments:snap.docs.map((d,i)=>publicComment(d.id,d.data(),!!likes[i]?.exists)),nextCursor:snap.size===25?snap.docs.at(-1).id:null};},
  async add(issue,identity,text,id){const ref=comments(issue).doc(id),limit=db.doc('geowebIssuePostingLimits/'+identity.account);return db.runTransaction(async tx=>{const [previous,rate]=await Promise.all([tx.get(ref),tx.get(limit)]);if(previous.exists){if(previous.data().actor!==identity.actor)throw Object.assign(new Error('다시 등록해 주세요.'),{status:409});return publicComment(id,previous.data());}const now=Date.now(),last=rate.data();if(last&&now-last.at<10000)throw Object.assign(new Error('잠시 뒤 다시 댓글을 남겨 주세요.'),{status:429});if(last?.textHash===hash(text)&&now-last.at<120000)throw Object.assign(new Error('같은 댓글은 잠시 뒤에 남겨 주세요.'),{status:409});const data={actor:identity.actor,author:identity.author,text,createdAt:now,likes:0,rankKey:rankKey(0,now)};tx.create(ref,data);tx.set(limit,{at:now,textHash:hash(text)});return publicComment(id,data);});},
  async like(issue,id,token,active){if(!/^[a-f0-9]{64}$/.test(token||''))throw Object.assign(new Error('좋아요를 준비하고 있어요. 다시 눌러 주세요.'),{status:401});const visitor=db.doc('geowebIssueVisitors/'+hash(token)),ref=comments(issue).doc(id),like=ref.collection('likes').doc(hash(token));return db.runTransaction(async tx=>{const [v,c,l]=await Promise.all([tx.get(visitor),tx.get(ref),tx.get(like)]);if(!v.exists)throw Object.assign(new Error('좋아요를 준비해 주세요.'),{status:401});if(!c.exists)throw Object.assign(new Error('댓글을 찾지 못했어요.'),{status:404});const now=Date.now();if(active===l.exists)return {likes:c.data().likes,liked:active};const inWindow=now-(v.data().likeWindowAt||0)<60000;if(inWindow&&(v.data().likeCount||0)>=30)throw Object.assign(new Error('잠시 뒤 다시 눌러 주세요.'),{status:429});const likes=Math.max(0,c.data().likes+(active?1:-1));if(active)tx.create(like,{createdAt:now});else tx.delete(like);tx.update(ref,{likes,rankKey:rankKey(likes,c.data().createdAt)});tx.update(visitor,{likeWindowAt:inWindow?v.data().likeWindowAt:now,likeCount:inWindow?(v.data().likeCount||0)+1:1});return {likes,liked:active};});}
 };
}
