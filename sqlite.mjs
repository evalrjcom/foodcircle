import {validBackup,newId} from './model.mjs?v=036';
// A portable relational schema. The JSON columns retain forward-compatible optional profile fields.
export const schema = [
 'CREATE TABLE IF NOT EXISTS friends(id TEXT PRIMARY KEY, payload TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS circles(id TEXT PRIMARY KEY, payload TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS gatherings(id TEXT PRIMARY KEY, payload TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS circle_members(circle_id TEXT REFERENCES circles(id) ON DELETE CASCADE, friend_id TEXT REFERENCES friends(id), PRIMARY KEY(circle_id,friend_id))',
 'CREATE TABLE IF NOT EXISTS gathering_members(gathering_id TEXT REFERENCES gatherings(id) ON DELETE CASCADE, friend_id TEXT REFERENCES friends(id), PRIMARY KEY(gathering_id,friend_id))',
 'CREATE TABLE IF NOT EXISTS meal_plans(gathering_id TEXT, friend_id TEXT, payload TEXT NOT NULL, PRIMARY KEY(gathering_id,friend_id), FOREIGN KEY(gathering_id,friend_id) REFERENCES gathering_members(gathering_id,friend_id) ON DELETE CASCADE)',
 'CREATE TABLE IF NOT EXISTS votes(gathering_id TEXT, friend_id TEXT, choice TEXT NOT NULL, PRIMARY KEY(gathering_id,friend_id), FOREIGN KEY(gathering_id,friend_id) REFERENCES gathering_members(gathering_id,friend_id) ON DELETE CASCADE)',
 'CREATE TABLE IF NOT EXISTS availability(gathering_id TEXT, friend_id TEXT, choice TEXT NOT NULL, PRIMARY KEY(gathering_id,friend_id), FOREIGN KEY(gathering_id,friend_id) REFERENCES gathering_members(gathering_id,friend_id) ON DELETE CASCADE)',
 'CREATE INDEX IF NOT EXISTS gathering_friend ON gathering_members(friend_id)',
 'CREATE INDEX IF NOT EXISTS circle_friend ON circle_members(friend_id)'
];
const tables=['friends','circles','gatherings','circle_members','gathering_members','meal_plans','votes','availability'];
export function encode(SQL,state){
 if(!validBackup(state))throw Error('Invalid database state');
 const db=new SQL.Database();
 try{db.run('PRAGMA foreign_keys=ON');db.run('BEGIN');for(const s of schema)db.run(s);db.run('PRAGMA user_version=1');
 for(const f of state.friends)db.run('INSERT INTO friends VALUES (?,?)',[f.id,JSON.stringify(f)]);
 for(const g of state.groups){const {members,...payload}=g;db.run('INSERT INTO circles VALUES (?,?)',[g.id,JSON.stringify(payload)]);for(const f of members)db.run('INSERT INTO circle_members VALUES (?,?)',[g.id,f])}
 for(const p of state.plans){const {members,responses,votes,availability,...payload}=p;db.run('INSERT INTO gatherings VALUES (?,?)',[p.id,JSON.stringify(payload)]);for(const f of members){db.run('INSERT INTO gathering_members VALUES (?,?)',[p.id,f]);if(Object.prototype.hasOwnProperty.call(responses,f))db.run('INSERT INTO meal_plans VALUES (?,?,?)',[p.id,f,JSON.stringify(responses[f])]);if(Object.prototype.hasOwnProperty.call(votes,f))db.run('INSERT INTO votes VALUES (?,?,?)',[p.id,f,votes[f]]);if(Object.prototype.hasOwnProperty.call(availability,f))db.run('INSERT INTO availability VALUES (?,?,?)',[p.id,f,availability[f]])}}
 db.run('COMMIT');return db.export()}finally{db.close()}
}
export function decode(SQL,bytes){
 const db=new SQL.Database(new Uint8Array(bytes));
 try{const rows=(q,args=[])=>{const s=db.prepare(q);try{s.bind(args);const out=[];while(s.step())out.push(s.getAsObject());return out}finally{s.free()}};
 if(rows('PRAGMA user_version')[0]?.user_version!==1)throw Error('Unsupported database schema');
 if(rows('PRAGMA integrity_check')[0]?.integrity_check!=='ok'||rows('PRAGMA foreign_key_check').length)throw Error('Database integrity failed');
 const parse=r=>{const x=JSON.parse(r.payload);if(x.id!==r.id)throw Error('Identifier mismatch');return x};
 const friends=rows('SELECT * FROM friends ORDER BY rowid').map(parse);
 const groups=rows('SELECT * FROM circles ORDER BY rowid').map(r=>({...parse(r),members:rows('SELECT friend_id FROM circle_members WHERE circle_id=? ORDER BY rowid',[r.id]).map(x=>x.friend_id)}));
 const plans=rows('SELECT * FROM gatherings ORDER BY rowid').map(r=>({...parse(r),members:rows('SELECT friend_id FROM gathering_members WHERE gathering_id=? ORDER BY rowid',[r.id]).map(x=>x.friend_id),responses:Object.fromEntries(rows('SELECT * FROM meal_plans WHERE gathering_id=?',[r.id]).map(x=>[x.friend_id,JSON.parse(x.payload)])),votes:Object.fromEntries(rows('SELECT * FROM votes WHERE gathering_id=?',[r.id]).map(x=>[x.friend_id,x.choice])),availability:Object.fromEntries(rows('SELECT * FROM availability WHERE gathering_id=?',[r.id]).map(x=>[x.friend_id,x.choice]))}));
 const state={version:1,friends,groups,plans};if(!validBackup(state))throw Error('Invalid database records');return state
 }finally{db.close()}
}
// One read/write transaction compares revision and commits bytes atomically across tabs.
export class SQLiteStore {
 constructor(SQL,db){this.SQL=SQL;this.db=db;this.rev=null}
 static async open(SQL){const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('foodcircle-sqlite',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Database upgrade blocked'))});return new SQLiteStore(SQL,db)}
 async read(){return new Promise((resolve,reject)=>{const r=this.db.transaction('snapshots').objectStore('snapshots').get('current');r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error)})}
 async load(){const row=await this.read();this.rev=row?.rev??null;return row?decode(this.SQL,row.bytes):null}
 async raw(){return (await this.read())?.bytes??null}
 async save(state,{replace=false}={}){const bytes=encode(this.SQL,state);const expected=this.rev;const rev=newId();await new Promise((resolve,reject)=>{const tx=this.db.transaction('snapshots','readwrite');const store=tx.objectStore('snapshots');let conflict=false;const r=store.get('current');r.onsuccess=()=>{if(!replace&&(r.result?.rev??null)!==expected){conflict=true;tx.abort();return}store.put({rev,bytes},'current')};tx.oncomplete=resolve;tx.onabort=()=>reject(Error(conflict?'Another tab changed the database. Export edits and reload.':'Database transaction aborted'));tx.onerror=()=>reject(tx.error)});this.rev=rev}
 async importBytes(bytes){return decode(this.SQL,bytes)}
 async browse(table){if(!tables.includes(table))throw Error('Unknown table');const bytes=await this.raw();if(!bytes)return [];const db=new this.SQL.Database(bytes);try{const result=db.exec('SELECT * FROM '+table+' LIMIT 100');return result.length?result[0].values.map(row=>Object.fromEntries(result[0].columns.map((c,i)=>[c,row[i]]))):[]}finally{db.close()}}
 async diagnostics(){const bytes=await this.raw();if(!bytes)return {bytes:0,tables:tables.length,integrity:'Empty'};decode(this.SQL,bytes);return {bytes:bytes.byteLength,tables:tables.length,integrity:'OK'}}
}
