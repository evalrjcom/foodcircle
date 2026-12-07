// Version every executable dependency to prevent mixed-release module graphs.
const CACHE='foodcircle-v041';
const ASSETS=['./','./index.html','./start.html','./launch-041.html','./launch-040.html','./launch-039.html','./launch-038.html','./launch-036.html','./launch-037.html','./foodcircle-041.js','./recovery.html','./style.css','./style.css?v=041','./boot.js?v=041','./start.mjs?v=041','./app.js?v=041','./model.mjs?v=041','./sqlite.mjs?v=041','./engines.mjs?v=041','./features.mjs?v=041','./db-worker.js?v=041','./menu-import.mjs?v=041','./exchange.mjs?v=041','./local-tools.mjs?v=041','./toolkit.mjs?v=041','./planning.mjs?v=041','./toolkit-ui.mjs?v=041','./store-adapter.mjs?v=041','./vendor/qrcode.js','./db-client.mjs?v=041','./vendor/sql-wasm.js?v=041','./vendor/sql-wasm.wasm?v=041','./recovery.js?v=041','./manifest.webmanifest','./icon.svg'];
const urls=new Set(ASSETS.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^foodcircle-v\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// OCR models are large. Cache them after their first successful request.
const ocrAssets=new Set(['tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','eng.traineddata.gz']
 .map(name=>new URL('./vendor/ocr/'+name,self.registration.scope).href));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(!u.href.startsWith(self.registration.scope))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(u.pathname.endsWith('/recovery.html')?'./recovery.html':u.pathname.endsWith('/launch-041.html')?'./launch-041.html':u.pathname.endsWith('/start.html')?'./start.html':'./index.html'))));return}if(ocrAssets.has(u.href)){
 e.respondWith((async()=>{
  const cached=await caches.match(e.request,{cacheName:CACHE});
  if(cached)return cached;
  const response=await fetch(e.request);
  if(response.ok){try{await (await caches.open(CACHE)).put(e.request,response.clone())}catch{}}
  return response;
 })());
 return;
}
if(!urls.has(u.href))return;e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)))});
