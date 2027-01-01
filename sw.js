const CACHE='purchase-tracker-v1.5.1';
const ASSETS=['./','./index.html','./styles.css?v=1.5.1','./model.js?v=1.5.1','./app.js?v=1.5.1','./manifest.webmanifest','./icon.svg'];
const urls=ASSETS.map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('purchase-tracker-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!urls.includes(event.request.url))return;
 event.respondWith((async()=>{
  try {
   const response=await fetch(event.request,{cache:'no-cache'});
   if(response.ok){try{await (await caches.open(CACHE)).put(event.request,response.clone());}catch{}return response;}
   return await caches.match(event.request)||response;
  }catch{return await caches.match(event.request)||new Response('离线资源尚未缓存',{status:503});}
 })());
});
