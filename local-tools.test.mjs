import test from 'node:test';
import assert from 'node:assert/strict';
import {passportCode,passportFromCode,datedSlot,restaurantHistory} from './local-tools.mjs';
import {openStoreAdapter} from './store-adapter.mjs';

const friend={name:'Zoë 🍜',likes:'Japanese',diet:'vegetarian',avoid:'onion',allergy:'peanuts',budget:98};
test('passport links round-trip Unicode and share restrictions only by consent',()=>{
 const publicCopy=passportFromCode(passportCode(friend)).payload.friends[0];
 assert.equal(publicCopy.name,friend.name);
 assert.equal(publicCopy.likes,friend.likes);
 assert.equal(publicCopy.allergy,'');
 assert.equal(publicCopy.budget,25);
 assert.equal(passportFromCode(passportCode(friend,true)).payload.friends[0].allergy,'peanuts');
});
test('malformed and oversize passport links fail before import',()=>{
 assert.throws(()=>passportFromCode('..'));
 assert.throws(()=>passportFromCode('abc'));
 assert.throws(()=>passportCode({...friend,likes:'🍜'.repeat(300)}));
});
test('only valid explicit poll dates can be adopted',()=>{
 assert.deepEqual(datedSlot('2028-02-29 17:45'),{date:'2028-02-29',time:'17:45'});
 for(const slot of ['Friday','2027-02-29 17:45','2028-02-29 24:00'])assert.equal(datedSlot(slot),null);
});
test('restaurant history combines reviews and supports multiword matching',()=>{
 const plans=[
  {venue:' Cafe ',cuisine:'Korean',feedback:{a:{rating:2}}},
  {venue:'cafe',cuisine:'Korean',feedback:{b:{rating:4}}},
  {venue:'House',cuisine:'Thai'}
 ];
 assert.deepEqual(restaurantHistory(plans,'korean cafe'),[{venue:'Cafe',cuisine:'Korean',visits:2,average:3}]);
 assert.deepEqual(restaurantHistory(plans,'no match'),[]);
});
test('adapter validates the persistence contract',async()=>{
 const store=Object.fromEntries(['load','save','raw','importBytes','browse','diagnostics'].map(name=>[name,()=>{}]));
 assert.equal(await openStoreAdapter(async()=>store),store);
 await assert.rejects(openStoreAdapter(()=>({load(){}})),/snapshot contract/);
});
