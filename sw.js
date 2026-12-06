// Versioned project cache; only intercept the application shell.
const CACHE='foodcircle-v032';
const ASSETS=['./','./index.html','./style.css','./app.js','./model.mjs','./sqlite.mjs','./engines.mjs','./features.mjs','./db-worker.js','./db-client.mjs','./vendor/sql-wasm.js','./vendor/sql-wasm.wasm','./manifest.webmanifest','./icon.svg'];
const urls=new Set(ASSETS.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k==='foodcircle-v1'||k==='foodcircle-v011'||k==='foodcircle-v012'||k==='foodcircle-v020'||k==='foodcircle-v030'||k==='foodcircle-v031')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!urls.has(e.request.url))return;e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)))});
