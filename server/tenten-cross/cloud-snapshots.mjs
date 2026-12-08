import {Firestore} from '@google-cloud/firestore';
// A single Cloud Run instance owns the room engine; Firestore restores rooms after replacement.
export async function openCloudSnapshots(){
 const db=new Firestore({projectId:process.env.GOOGLE_CLOUD_PROJECT||'parcyun'}),collection=db.collection('tentenCrossRuntime'),known=new Map();let pending=Promise.resolve();
 async function load(){const docs=await collection.get(),parts=new Map(docs.docs.map(d=>[d.id,d.data()])),rooms=[];for(const [id,meta]of parts){if(!/^\d{6}$/.test(id)||meta.expiresAt?.toMillis()<=Date.now())continue;let json='';for(let i=0;i<meta.parts;i++)json+=parts.get(`${id}-${i}`)?.json||'';try{const r=JSON.parse(json);if(Date.now()-r.started<7200000){rooms.push([id,r]);known.set(id,json);}}catch{console.error('Unable to restore room',id);}}return rooms;}
 function save(rooms){const snapshot=[...rooms].map(([id,r])=>[id,JSON.stringify(r)]);pending=pending.catch(e=>console.error('Room persistence retry after',e.message)).then(async()=>{for(const[id,json]of snapshot){if(known.get(id)===json)continue;const room=JSON.parse(json),expiresAt=new Date(room.started+7200000),chunks=[];for(let i=0;i<json.length;i+=100000)chunks.push(json.slice(i,i+100000));const batch=db.batch();chunks.forEach((json,i)=>batch.set(collection.doc(`${id}-${i}`),{json,expiresAt}));batch.set(collection.doc(id),{parts:chunks.length,expiresAt});await batch.commit();known.set(id,json);}});return pending;}
 return{load,save,close:()=>pending};
}
