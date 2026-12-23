// Keep only public display assets here. Room data belongs to the open tab.
const cacheName='grads-wall-v1'
const assets=['./','./photos.js','./dexter-qr.js?v=20261218-host','./GradUI.woff2','./Pretendard.woff2']
const paths=new Set(assets.map(file=>new URL(file,self.location.href).href))
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)))
})
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 url.hash=''
 if(request.mode==='navigate'&&url.origin===self.location.origin&&/^\/grads-message\/(index\.html)?$/.test(url.pathname)){
  url.pathname='/grads-message/'
  url.search=''
 }
 if(!paths.has(url.href))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName).catch(()=>null)
  if(!cache)return fetch(request)
  try{
   const response=await fetch(request)
   if(response.status>=500)return await cache.match(url.href)||response
   if(response.ok&&!response.redirected)await cache.put(url.href,response.clone()).catch(()=>{})
   return response
  }catch(error){
   return await cache.match(url.href)||Promise.reject(error)
  }
 })())
})
