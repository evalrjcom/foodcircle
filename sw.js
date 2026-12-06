// Cache release-specific files. Keep old clients coherent until all old tabs close.
const CACHE='foodcircle-v034';
const ASSETS=['./','./index.html','./style.css','./app.js?v=034','./model.mjs','./sqlite.mjs','./engines.mjs','./features.mjs','./db-worker.js?v=034','./menu-import.mjs?v=034','./db-client.mjs?v=034','./vendor/sql-wasm.js?v=034','./vendor/sql-wasm.wasm?v=034','./manifest.webmanifest','./icon.svg'];
const urls=new Set(ASSETS.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^foodcircle-v\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(!u.href.startsWith(self.registration.scope))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return}if(!urls.has(u.href))return;e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)))});
