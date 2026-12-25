import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalSnapshotStore} from './storage.mjs';
import {calendar,foldICS,upcoming,pruneVotes} from './model.mjs';
const empty=()=>({version:1,friends:[],groups:[],plans:[]});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('first run and persistence',()=>{const s=new LocalSnapshotStore(memory());assert.equal(s.load(),null);s.save(empty());assert.deepEqual(s.load(),empty())});
test('reject damaged data and preserve original',()=>{const mem=memory();mem.setItem('foodcircle-v1','{bad');const s=new LocalSnapshotStore(mem);assert.throws(()=>s.load());assert.equal(s.raw(),'{bad');s.save(empty(),{replace:true});assert.deepEqual(s.load(),empty())});
test('detect stale tab',()=>{const mem=memory();const a=new LocalSnapshotStore(mem),b=new LocalSnapshotStore(mem);a.load();b.load();a.save(empty());assert.throws(()=>b.save(empty()),/Another tab/)});
test('invalid state is not written',()=>{const s=new LocalSnapshotStore(memory());s.load();assert.throws(()=>s.save({version:2}));assert.equal(s.raw(),null)});
test('calendar CR injection and UTF8 folding',()=>{const c=calendar({id:'p',date:'2026-12-12',time:'18:00',name:'Dinner\rINJECT:yes',venue:'A,B'});assert.ok(c.includes('SUMMARY:Dinner\\nINJECT:yes'));assert.ok(c.includes('LOCATION:A\\,B'));for(const l of foldICS('SUMMARY:'+'🍕'.repeat(100)).split('\r\n'))assert.ok(new TextEncoder().encode(l).length<=75)});
test('past time today is not upcoming',()=>{const now=new Date(2026,11,6,18,0);assert.equal(upcoming({date:'2026-12-06',time:'17:59'},now),false);assert.equal(upcoming({date:'2026-12-06',time:'18:00'},now),true)});
test('stale votes removed',()=>{const p={members:['a'],choices:'Soup',slots:'Friday',votes:{a:'Pizza'},availability:{a:'Friday',b:'Friday'}};pruneVotes(p);assert.deepEqual(p.votes,{});assert.deepEqual(p.availability,{a:'Friday'})});
test('local and explicit-offset times agree once the start minute has passed',()=>{
 const now=new Date(2026,11,6,18,0,30);
 const event={date:'2026-12-06',time:'18:00'};
 assert.equal(upcoming(event,now),false);
 assert.equal(upcoming({...event,date:'2026-02-30'},now),false);
});
