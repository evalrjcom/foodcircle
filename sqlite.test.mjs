import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from './vendor/sql-wasm.js';
import {encode,decode,SQLiteStore} from './sqlite.mjs';
import {menuIdeas,venueRanking,coordination} from './engines.mjs';
const SQL=await initSqlJs();
const f={id:'a',name:'Alex',likes:'pizza',avoid:'onion',allergy:'peanut',diet:'',budget:20};
const p={id:'p',name:'Dinner',venue:'Home',mode:'fixed',policy:'yes',date:'2026-12-12',time:'18:00',menu:'',choices:'Pizza',slots:'Friday',members:['a'],responses:{a:{mode:'bring',food:'Pizza',arrival:'17:45',notes:''}},votes:{a:'Pizza'},availability:{a:'Friday'}};
test('SQLite relational round trip',()=>{const state={version:1,friends:[f],groups:[{id:'g',name:'Group',members:['a']}],plans:[p]};assert.deepEqual(decode(SQL,encode(SQL,state)),state)});
test('invalid records rejected',()=>assert.throws(()=>encode(SQL,{version:1,friends:[],groups:[],plans:[p]})));
test('menu price and ingredient filtering',()=>assert.deepEqual(menuIdeas(f,'Pizza | onion | 10\nPizza | cheese | 12\nPizza | cheese | 30\nSalad | greens | 5').map(x=>x.name),['Pizza','Salad']));
test('rank choices',()=>assert.equal(venueRanking([f],'Soup\nPizza')[0].choice,'Pizza'));
test('policy affects timeline',()=>{assert.equal(coordination(p).planned,1);assert.equal(coordination({...p,policy:'no'}).planned,0)});

test('legacy meal records and optional pickup estimates use the same schema',()=>{
 const state={version:1,friends:[f],groups:[],plans:[p]};
 const bytes=encode(SQL,state);
 assert.deepEqual(decode(SQL,bytes),state);
 const updated=structuredClone(state);
 Object.assign(updated.plans[0].responses.a,{pickupDate:'2026-12-13',travel:'0',prep:'25'});
 assert.deepEqual(decode(SQL,encode(SQL,updated)),updated);
 updated.plans[0].responses.a.prep='721';
 assert.throws(()=>encode(SQL,updated),/Invalid database state/);
});
test('reject orphan and duplicate relationships even when the imported table has no foreign keys',()=>{
 const state={version:1,friends:[f],groups:[],plans:[p]};
 const pristine=encode(SQL,state);
 for(const inserts of [
  [['missing-plan',f.id,'Pizza']],
  [[p.id,f.id,'Pizza'],[p.id,f.id,'Soup']]
 ]){
  const db=new SQL.Database(pristine);
  try{
   db.run('DROP TABLE votes; CREATE TABLE votes(gathering_id TEXT, friend_id TEXT, choice TEXT)');
   for(const values of inserts)db.run('INSERT INTO votes VALUES (?,?,?)',values);
   assert.throws(()=>decode(SQL,db.export()),/database relationship/);
  }finally{db.close()}
 }
});

test('a failed snapshot write aborts and leaves its loaded revision intact',async()=>{
 const read={result:{rev:'before'}};
 const tx={
  objectStore:()=>({
   get(){queueMicrotask(()=>read.onsuccess());return read},
   put(){throw new DOMException('Quota exceeded','QuotaExceededError')}
  }),
  abort(){queueMicrotask(()=>this.onabort())}
 };
 const store=new SQLiteStore(SQL,{transaction:()=>tx});
 store.rev='before';
 await assert.rejects(store.save({version:1,friends:[],groups:[],plans:[]}),{name:'QuotaExceededError'});
 assert.equal(store.rev,'before');
});
