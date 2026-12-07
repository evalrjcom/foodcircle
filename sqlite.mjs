import {validBackup,newId} from './model.mjs?v=041';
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
 const statements=new Map();
 // Reuse prepared statements for each table across the snapshot.
 const insert=(sql,args)=>{
  if(!statements.has(sql))statements.set(sql,db.prepare(sql));
  statements.get(sql).run(args);
 };
 try{db.run('PRAGMA foreign_keys=ON');db.run('BEGIN');for(const s of schema)db.run(s);db.run('PRAGMA user_version=1');
 for(const f of state.friends)insert('INSERT INTO friends VALUES (?,?)',[f.id,JSON.stringify(f)]);
 for(const g of state.groups){const {members,...payload}=g;insert('INSERT INTO circles VALUES (?,?)',[g.id,JSON.stringify(payload)]);for(const f of members)insert('INSERT INTO circle_members VALUES (?,?)',[g.id,f])}
 for(const p of state.plans){const {members,responses,votes,availability,...payload}=p;insert('INSERT INTO gatherings VALUES (?,?)',[p.id,JSON.stringify(payload)]);for(const f of members){insert('INSERT INTO gathering_members VALUES (?,?)',[p.id,f]);if(Object.prototype.hasOwnProperty.call(responses,f))insert('INSERT INTO meal_plans VALUES (?,?,?)',[p.id,f,JSON.stringify(responses[f])]);if(Object.prototype.hasOwnProperty.call(votes,f))insert('INSERT INTO votes VALUES (?,?,?)',[p.id,f,votes[f]]);if(Object.prototype.hasOwnProperty.call(availability,f))insert('INSERT INTO availability VALUES (?,?,?)',[p.id,f,availability[f]])}}
 db.run('COMMIT');return db.export()}finally{for(const statement of statements.values())statement.free();db.close()}
}
export function decode(SQL,bytes){
 const db=new SQL.Database(new Uint8Array(bytes));
 try{const rows=(q,args=[])=>{const s=db.prepare(q);try{s.bind(args);const out=[];while(s.step())out.push(s.getAsObject());return out}finally{s.free()}};
 db.run('PRAGMA trusted_schema=OFF');
 const physicalTables=new Set(rows("SELECT name FROM sqlite_schema WHERE type='table'").map(row=>row.name));
 if(!tables.every(table=>physicalTables.has(table)))throw Error('Missing database tables');
 if(rows('PRAGMA user_version')[0]?.user_version!==1)throw Error('Unsupported database schema');
 if(rows('PRAGMA integrity_check')[0]?.integrity_check!=='ok'||rows('PRAGMA foreign_key_check').length)throw Error('Database integrity failed');
 const parse=r=>{const x=JSON.parse(r.payload);if(x.id!==r.id)throw Error('Identifier mismatch');return x};
 // Read each relationship table once and preserve insertion order for members.
 const grouped=(table,key,parents)=>{
  const rowsByParent=new Map();
  for(const row of rows('SELECT * FROM '+table+' ORDER BY rowid')){
   const parent=row[key];
   // Validate references independently of the schema declared in an imported database.
   if(!parents.has(parent))throw Error('Invalid database relationship');
   if(!rowsByParent.has(parent))rowsByParent.set(parent,new Map());
   const siblings=rowsByParent.get(parent);
   if(siblings.has(row.friend_id))throw Error('Duplicate database relationship');
   siblings.set(row.friend_id,row);
  }
  return id=>[...rowsByParent.get(id)?.values()||[]];
 };
 const friends=rows('SELECT * FROM friends ORDER BY rowid').map(parse);
 const circles=rows('SELECT * FROM circles ORDER BY rowid').map(parse);
 const gatherings=rows('SELECT * FROM gatherings ORDER BY rowid').map(parse);
 const identifiers=items=>new Set(items.map(item=>item.id));
 const circleMembers=grouped('circle_members','circle_id',identifiers(circles));
 const gatheringIds=identifiers(gatherings);
 const gatheringMembers=grouped('gathering_members','gathering_id',gatheringIds);
 const meals=grouped('meal_plans','gathering_id',gatheringIds);
 const votes=grouped('votes','gathering_id',gatheringIds);
 const availability=grouped('availability','gathering_id',gatheringIds);
 const members=rows=>rows.map(x=>x.friend_id);
 const choices=rows=>Object.fromEntries(rows.map(x=>[x.friend_id,x.choice]));
 const groups=circles.map(group=>({...group,members:members(circleMembers(group.id))}));
 const plans=gatherings.map(plan=>({
  ...plan,
  members:members(gatheringMembers(plan.id)),
  responses:Object.fromEntries(meals(plan.id).map(x=>[x.friend_id,JSON.parse(x.payload)])),
  votes:choices(votes(plan.id)),
  availability:choices(availability(plan.id))
 }));
 const state={version:1,friends,groups,plans};if(!validBackup(state))throw Error('Invalid database records');return state
 }finally{db.close()}
}
// Restores also use compare-and-swap. A confirmation in one tab cannot override a newer save in another.
export class SQLiteStore {
 constructor(SQL,db){this.SQL=SQL;this.db=db;this.rev=null}
 static async open(SQL,name='foodcircle-sqlite'){
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(name,1);
   let blocked=false;
   request.onupgradeneeded=()=>request.result.createObjectStore('snapshots');
   request.onblocked=()=>{blocked=true;reject(Error('Database upgrade blocked'))};
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    // A previously blocked request can succeed after its caller has already given up.
    if(blocked){request.result.close();return}
    resolve(request.result);
   };
  });
  db.onversionchange=()=>db.close();
  return new SQLiteStore(SQL,db);
 }
 async read(){return new Promise((resolve,reject)=>{const r=this.db.transaction('snapshots').objectStore('snapshots').get('current');r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error)})}
 async load(){const row=await this.read();this.rev=row?.rev??null;return row?decode(this.SQL,row.bytes):null}
 async raw(){return (await this.read())?.bytes??null}
 async save(state){
  const started=performance.now();
  const bytes=encode(this.SQL,state),expected=this.rev,rev=newId();
  const encoded=performance.now();
  await new Promise((resolve,reject)=>{
   const tx=this.db.transaction('snapshots','readwrite');
   const store=tx.objectStore('snapshots');
   const read=store.get('current');
   let failure;
   read.onsuccess=()=>{
    if((read.result?.rev??null)!==expected){
     failure=Error('Another tab changed the database. Export edits and reload.');
     tx.abort();
     return;
    }
    try{store.put({rev,bytes},'current')}
    catch(error){failure=error;tx.abort()}
   };
   tx.oncomplete=resolve;
   // A bubbling request error can arrive before tx.error is populated. Reject on abort.
   tx.onabort=()=>reject(failure||tx.error||Error('Database transaction aborted'));
  });
  this.rev=rev;
  return {bytes:bytes.byteLength,tables:tables.length,integrity:'Encoded',encodeMs:encoded-started,commitMs:performance.now()-encoded};
 }
 async importBytes(bytes){return decode(this.SQL,bytes)}
 async browse(table){if(!tables.includes(table))throw Error('Unknown table');const bytes=await this.raw();if(!bytes)return [];const db=new this.SQL.Database(bytes);try{db.run('PRAGMA trusted_schema=OFF');const result=db.exec('SELECT * FROM '+table+' LIMIT 100');return result.length?result[0].values.map(row=>Object.fromEntries(result[0].columns.map((c,i)=>[c,row[i]]))):[]}finally{db.close()}}
 async diagnostics(){const bytes=await this.raw();if(!bytes)return {bytes:0,tables:tables.length,integrity:'Empty'};decode(this.SQL,bytes);return {bytes:bytes.byteLength,tables:tables.length,integrity:'OK'}}
}

// Benchmark realistic snapshot saves in a fresh database with an unrelated name.
export async function benchmarkSQLite(SQL,size){
 if(![100,350,800].includes(size))throw Error('Choose a supported benchmark size.');
 const friends=Array.from({length:24},(_,i)=>({id:'fixture-'+i,name:'Test profile '+i,likes:'pizza,rice',avoid:'',diet:'',allergy:'',budget:30}));
 const members=friends.map(friend=>friend.id);
 const plans=Array.from({length:size},(_,i)=>({
  id:'test-'+i,name:'Synthetic gathering '+i,mode:'potluck',date:'2028-06-15',time:'18:30',venue:'Example venue',
  policy:'yes',members:[...members],menu:'Pizza | Italian | 12\nRice bowl | Japanese | 10',choices:'Italian\nJapanese',slots:'',
  votes:{},availability:{},responses:Object.fromEntries(members.map((id,n)=>[id,{mode:'share',food:'Test dish '+n,
   arrival:'18:25',notes:'Synthetic coordination notes. '.repeat(6)}]))
 }));
 const fixture={version:1,friends,groups:[],plans};
 const name='foodcircle-benchmark-'+newId();
 let store;
 try{
  store=await SQLiteStore.open(SQL,name);
  await store.save(fixture); // Warm up the SQLite runtime and allocate the scratch database.
  const samples=[];
  for(let i=0;i<5;i++){
   const revision={...fixture,plans:[{...plans[0],name:'Synthetic edit '+i},...plans.slice(1)]};
   samples.push(await store.save(revision));
  }
  return {size,bytes:samples[0].bytes,samples};
 }finally{
  store?.db.close();
  await new Promise((resolve,reject)=>{
   const request=indexedDB.deleteDatabase(name);
   request.onsuccess=resolve;
   request.onerror=()=>reject(request.error);
   request.onblocked=()=>reject(Error('Scratch database cleanup is blocked.'));
  });
 }
}
