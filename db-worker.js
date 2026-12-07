// Isolate SQL and snapshot encoding from the mobile UI.
importScripts('./vendor/sql-wasm.js?v=041');
let storePromise;
self.onmessage=async ({data:{id,method,args=[]}})=>{try{storePromise??=Promise.all([initSqlJs({locateFile:f=>'./vendor/'+f+'?v=041'}),import('./sqlite.mjs?v=041')]).then(([SQL,m])=>m.SQLiteStore.open(SQL));const store=await storePromise;if(!['load','save','raw','diagnostics','browse','importBytes'].includes(method))throw Error('Unknown database operation');const value=await store[method](...args);self.postMessage({id,value})}catch(e){self.postMessage({id,error:String(e.message||e)})}};
