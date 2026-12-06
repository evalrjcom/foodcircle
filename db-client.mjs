export class WorkerStore{
 constructor(){this.worker=new Worker(new URL('./db-worker.js',import.meta.url));this.pending=new Map();this.id=0;this.worker.onmessage=({data:m})=>{const p=this.pending.get(m.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(m.id);m.error?p.reject(Error(m.error)):p.resolve(m.value)};this.worker.onerror=()=>this.fail('Database worker failed');this.worker.onmessageerror=()=>this.fail('Database worker message failed')}
 fail(message){for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error(message))}this.pending.clear();this.worker.terminate();this.dead=true}
 call(method,...args){if(this.dead)return Promise.reject(Error('Database worker unavailable; reload'));return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>this.fail('Database operation timed out'),30000);this.pending.set(id,{resolve,reject,timer});this.worker.postMessage({id,method,args})})}
 load(){return this.call('load')} save(...args){return this.call('save',...args)} raw(){return this.call('raw')} diagnostics(){return this.call('diagnostics')} browse(t){return this.call('browse',t)} importBytes(b){return this.call('importBytes',b)}
}
