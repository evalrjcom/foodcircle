import test from 'node:test';
import assert from 'node:assert/strict';
import {inviteGuest,makeReply,reviewReply,combineBackup,reviewBackup,hostOrder,repeatGathering,compareMenus,itineraryCalendar,shoppingItems,dayOfItems,venueRecord} from './toolkit.mjs';
import {makePackage,mergePackage} from './exchange.mjs';
import initSqlJs from './vendor/sql-wasm.js';
import {encode,decode} from './sqlite.mjs';
import {validBackup} from './model.mjs';

const guest={id:'alex',name:'Alex',likes:'pizza',avoid:'',diet:'',allergy:'',budget:18,hostVolunteer:'yes'};
const friend={...guest,id:'sam',name:'Sam'};
const plan={id:'meal',name:'Dinner',venue:'Cafe',mode:'progressive',policy:'yes',date:'2027-01-10',time:'19:00',
 menu:'Pizza | Italian | 12\nPizza special | Italian | 25',choices:'Cafe',slots:'Friday\nSaturday',
 members:['alex','sam'],responses:{},availability:{},votes:{}};
const backup={version:1,friends:[guest,friend],groups:[],plans:[plan]};
const invitation=inviteGuest(plan,guest);
const reply=makeReply(invitation,{slots:['Saturday'],mode:'bring',food:' Pizza ',arrival:'18:45',notes:'Lobby'});

test('invitation reveals only the invited name, and replies affect only that guest',()=>{
 assert.equal(invitation.guest,'Alex');
 assert.equal(JSON.stringify(invitation).includes('Sam'),false);
 const next=reviewReply({...plan,responses:{alex:{cost:'3.50'}}},reply);
 assert.deepEqual(next.multiAvailability,{alex:['Saturday']});
 assert.deepEqual(next.responses,{alex:{mode:'bring',food:'Pizza',arrival:'18:45',notes:'Lobby',cost:'3.50'}});
 assert.deepEqual(plan.responses,{});
 assert.equal(validBackup({...backup,plans:[next]}),true);
});
test('reject replies that no longer fit the gathering',()=>{
 for(const changed of [{date:'2027-01-11'},{policy:'no'},{slots:'Friday'},{members:['sam']}]){
  assert.throws(()=>reviewReply({...plan,...changed},reply));
 }
 assert.throws(()=>reviewReply(undefined,reply));
});
test('backup preview and per-record choices retain local-only data',()=>{
 const conflict={...guest,name:'A. Example'};
 const incoming={...backup,friends:[conflict,{...friend,id:'new'},{...friend}]};
 assert.deepEqual(reviewBackup(backup,incoming).filter(x=>x.collection==='friends').map(x=>x.status),['conflict','new','duplicate']);
 assert.equal(combineBackup(backup,incoming,[]).friends[0].name,'Alex');
 assert.equal(combineBackup(backup,incoming,['friends:alex']).friends[0].name,'A. Example');
 assert.equal(combineBackup(backup,{...incoming,plans:[]},[]).plans.length,1);
});
test('repeat keeps venue and stop spacing while resetting attendance decisions',()=>{
 const stop={id:'stop',date:'2027-01-11',time:'00:30',name:'Dessert END:VCALENDAR',address:'Next cafe',duration:30,attendees:['alex']};
 const original={...plan,itinerary:[stop],responses:{alex:reply.meal},shoppingDone:['plates']};
 const copy=repeatGathering(original,'2027-02-10');
 assert.equal(copy.itinerary[0].date,'2027-02-11');
 assert.equal(copy.policy,'unknown');
 assert.deepEqual(copy.responses,{});
 assert.deepEqual(copy.shoppingDone,[]);
 const ics=itineraryCalendar({...original,itinerary:[stop,{...stop,id:'second',time:'02:00'}]});
 assert.equal(ics.match(/^BEGIN:VEVENT$/gm).length,2);
 assert.equal(ics.match(/^END:VCALENDAR$/gm).length,1);
 assert.match(itineraryCalendar({...original,mode:'potluck'}),/^LOCATION:Cafe$/m);
});
test('host rotation, venue memory and budget comparison use recorded data',()=>{
 const historic={...plan,hostId:'alex',venueDetails:{date:'2027-01-09'}};
 assert.equal(hostOrder([guest,friend],[historic],'2027-01-12')[0].friend.id,'sam');
 assert.equal(venueRecord([historic],' cafe ','other'),historic);
 assert.deepEqual(compareMenus([plan],[guest],[])[0].guests[0].ideas.map(x=>x.price),[12]);
});
test('shopping and pickup checklist obey the venue policy',()=>{
 const potluck={...plan,supplies:'Ice\nPlates',responses:{alex:{mode:'share',food:'Pizza',arrival:'18:50',notes:'',servings:'4'},
  sam:{mode:'bring',food:'Cake',arrival:'19:00',travel:'30',prep:'15',notes:''}}};
 assert.equal(shoppingItems(potluck,x=>x)[0].label,'Pizza · alex · 4 servings');
 assert.equal(dayOfItems(potluck,x=>x)[0].timing.orderBy,'2027-01-10 18:15');
 assert.equal(shoppingItems({...potluck,policy:'no'},x=>x).length,2);
 assert.equal(dayOfItems({...potluck,policy:'no'},x=>x)[0].timing,null);
});

test('new toolkit fields persist in SQLite and portable itineraries remap attendance',async()=>{
 const stop={id:'dessert',date:'2027-01-11',time:'00:30',name:'Dessert',address:'Cafe Two',duration:30,attendees:['alex']};
 const record={...plan,itinerary:[stop],hostId:'alex',venueDetails:{date:'2027-01-03',confirmedBy:'Casey',
  outsideFood:'Allowed',parking:'Main Street',accessibility:'Step-free'},supplies:'Plates',shoppingDone:['supply:Plates']};
 const data={...backup,plans:[record]};
 const SQL=await initSqlJs();
 assert.deepEqual(decode(SQL,encode(SQL,data)),data);
 const packageFile=makePackage(data,'gathering',record.id);
 const result=mergePackage({version:1,friends:[],groups:[],plans:[]},packageFile);
 assert.deepEqual(result.plans[0].itinerary[0].attendees,[result.friends[0].id]);
 assert.equal(result.plans[0].venueDetails,undefined);
});
