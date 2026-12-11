export class WorkerStore{
 constructor(){this.worker=new Worker(new URL('./db-worker.js?v=041',import.meta.url));this.pending=new Map();this.id=0;this.worker.onmessage=({data:m})=>{const p=this.pending.get(m.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(m.id);m.error?p.reject(Error(m.error)):p.resolve(m.value)};this.worker.onerror=e=>{e.preventDefault?.();this.fail('Database worker failed'+(e.message?': '+e.message:''))};this.worker.onmessageerror=()=>this.fail('Database worker message failed')}
 close(){this.fail('Database worker closed')}
 fail(message){for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error(message))}this.pending.clear();this.worker.terminate();this.dead=true}
 call(method,...args){if(this.dead)return Promise.reject(Error('Database worker unavailable; reload'));return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>this.fail('Database operation timed out'),30000);this.pending.set(id,{resolve,reject,timer});try{this.worker.postMessage({id,method,args})}catch(error){clearTimeout(timer);this.pending.delete(id);reject(error)}})}
 load(){return this.call('load')} save(...args){return this.call('save',...args)} raw(){return this.call('raw')} diagnostics(){return this.call('diagnostics')} browse(t){return this.call('browse',t)} importBytes(b){return this.call('importBytes',b)}
}

// Safari and embedded WebKit can fail classic-worker dynamic imports or worker WASM startup.
// Use the same SQLiteStore and IndexedDB database on the window, never a second database.
let runtime;
function loadRuntime(){
 if(typeof globalThis.initSqlJs==='function')return Promise.resolve(globalThis.initSqlJs);
 if(runtime)return runtime;
 runtime=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=new URL('./vendor/sql-wasm.js?v=041',import.meta.url).href;
  const timeout=setTimeout(()=>{script.remove();reject(Error('SQLite script timed out'))},12000);
  script.onload=()=>{clearTimeout(timeout);typeof globalThis.initSqlJs==='function'?resolve(globalThis.initSqlJs):reject(Error('SQLite runtime missing'))};
  script.onerror=()=>{clearTimeout(timeout);script.remove();reject(Error('SQLite runtime could not be loaded'))};
  document.head.append(script);
 }).catch(e=>{runtime=null;throw e});
 return runtime
}
let sqliteRuntime;
function mainRuntime(){
 sqliteRuntime??=loadRuntime().then(init=>withDeadline(
  init({locateFile:f=>new URL('./vendor/'+f+'?v=041',import.meta.url).href}),15000,'SQLite WASM startup timed out'
 )).catch(error=>{sqliteRuntime=null;throw error});
 return sqliteRuntime;
}
export async function openMainStore(){
 const SQL=await mainRuntime();
 const {SQLiteStore}=await import('./sqlite.mjs?v=041');
 return SQLiteStore.open(SQL);
}
export async function inspectSQLiteBackup(bytes){
 const SQL=await mainRuntime();
 const {decode}=await import('./sqlite.mjs?v=041');
 return decode(SQL,bytes);
}
export async function runMainBenchmark(size){
 const SQL=await mainRuntime();
 const {benchmarkSQLite}=await import('./sqlite.mjs?v=041');
 return benchmarkSQLite(SQL,size);
}
export function preferMainThread(ua='',platform='',touch=0){
 // iPad desktop-mode identifies as MacIntel; Safari on Mac also takes this path.
 return /iPad|iPhone|iPod/.test(ua)||(platform==='MacIntel'&&touch>1)||(/Safari\//.test(ua)&&!/Chrome\/|Chromium\/|Edg\/|OPR\//.test(ua))
}

export function withDeadline(p,ms,message){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(message)),ms);Promise.resolve(p).then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})})}
