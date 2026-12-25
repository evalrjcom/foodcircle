import test from 'node:test';
import assert from 'node:assert/strict';
import {makePackage,inspectPackage,mergePackage,pickupPlan} from './exchange.mjs';
const f={id:'f',name:'Friend',likes:'pizza',avoid:'onion',diet:'vegan',allergy:'peanuts',budget:99,wishlist:'Private'};
const p={id:'p',name:'Dinner',venue:'Home',mode:'fixed',policy:'yes',date:'2026-12-12',time:'18:00',menu:'Pizza',choices:'',slots:'',members:['f'],responses:{f:{mode:'bring',food:'Pizza',arrival:'18:00',notes:'Secret',cost:'15'}},votes:{},availability:{},feedback:{f:{rating:5,note:'Secret'}}};
const state={version:1,friends:[f],groups:[{id:'g',name:'Circle',members:['f']}],plans:[p]};
test('share defaults do not expose budgets, restrictions, wishlist or meal responses',()=>{const x=makePackage(state,'gathering','p');assert.equal(x.payload.friends[0].budget,25);assert.equal(x.payload.friends[0].allergy,'');assert.equal(x.payload.plans[0].policy,'unknown');assert.deepEqual(x.payload.plans[0].responses,{});assert.ok(!JSON.stringify(x).includes('Secret'));assert.ok(!JSON.stringify(x).includes('Private'));assert.equal(inspectPackage(x).friends,1)});
test('explicit restrictions and non-destructive remapping',()=>{const x=makePackage(state,'circle','g',true);let n=0;const merged=mergePackage(state,x,()=> 'new-'+(++n));assert.deepEqual(merged.friends[0],f);assert.equal(merged.friends[1].allergy,'peanuts');assert.deepEqual(merged.groups[1].members,[merged.friends[1].id]);assert.notEqual(merged.groups[1].id,'g')});
test('untrusted package fields stripped, invalid links rejected',()=>{const x=makePackage(state,'friend','f');x.payload.friends[0].allergy='peanuts';x.payload.friends[0].budget=999;const m=mergePackage(state,x,()=> 'new-f');assert.equal(m.friends[1].allergy,'');assert.equal(m.friends[1].budget,25);x.payload.friends.push({...f,id:'extra'});assert.throws(()=>inspectPackage(x))});
test('pickup timeline across midnight and invalid inputs',()=>{assert.deepEqual(pickupPlan('2026-12-12','00:10',20,30),{orderBy:'2026-12-11 23:20',pickupBy:'2026-12-11 23:50',arrival:'2026-12-12 00:10'});assert.equal(pickupPlan('2026-02-30','18:00',20,30),null);assert.equal(pickupPlan('2026-12-12','18:00',-1,30),null)});
test('pickup calculation rejects calendar underflow',()=>{
 assert.equal(pickupPlan('0000-01-01','00:00',15,0),null);
});
