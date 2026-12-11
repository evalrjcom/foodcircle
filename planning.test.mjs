import test from 'node:test';
import assert from 'node:assert/strict';
import {previewReschedule,changeCard,ingredientHistory,makeIngredientCheck,inspectBackupFile,currentChange} from './planning.mjs';
import {makePackage} from './exchange.mjs';
import {validBackup} from './model.mjs';

const a={id:'a',name:'Alex',likes:'',avoid:'',diet:'',allergy:'peanuts',budget:15};
const plan={id:'p',name:'Dinner',venue:'Cafe',date:'2028-04-01',time:'00:15',offset:'-04:00',mode:'progressive',policy:'yes',duration:60,
 members:['a'],responses:{a:{mode:'bring',food:'Soup',arrival:'00:10',notes:'Private',travel:'30',prep:'20'}},
 votes:{},availability:{},multiAvailability:{a:['2028-04-01 00:15']},menu:'',choices:'',slots:'2028-04-01 00:15\n2028-04-02 00:30',
 itinerary:[{id:'dessert',name:'Dessert',address:'Cafe',date:'2028-04-01',time:'00:30',duration:45,attendees:['a']}]};
const backup={version:1,friends:[a],groups:[],plans:[plan]};

test('reschedule previews availability, new overlaps and pickup deadlines without writing',()=>{
 const later={...plan,date:'2028-04-02',time:'00:30'};
 const other={...plan,id:'other',name:'Another dinner',itinerary:[],mode:'fixed',date:'2028-04-02',time:'00:50'};
 const preview=previewReschedule(plan,later,[plan,other]);
 assert.deepEqual(preview.availability,[{id:'a',before:'available',after:'unavailable'}]);
 assert.equal(preview.overlaps[0].stop,'Dessert');
 assert.equal(preview.overlaps[0].other.id,'other');
 assert.equal(preview.pickupChanges[0].before.pickupBy,'2028-03-31 23:40');
 assert.equal(preview.pickupChanges[0].after.pickupBy,'2028-04-01 23:55');
 assert.equal(preview.next.itinerary[0].time,'00:45');
 assert.equal(plan.responses.a.arrival,'00:10');
 assert.ok(validBackup({...backup,plans:[preview.next]}));
});
test('venue change invalidates pickup permissions and cards include only selected updates',()=>{
 const preview=previewReschedule(plan,{...plan,venue:'New Cafe'},[plan]);
 assert.equal(preview.next.policy,'unknown');
 assert.equal(preview.pickupChanges[0].after,null);
 assert.equal(changeCard(preview.next,{includeSchedule:true,guestId:'',instructions:''}),'Dinner\nUpdated venue: New Cafe');
 assert.match(changeCard(preview.next,{includeSchedule:false,guestId:'a',instructions:'Use the north door.'}),/pending venue confirmation/);
 assert.doesNotMatch(changeCard(preview.next,{includeSchedule:true,guestId:'a',instructions:''}),/Alex|Soup|Private|peanuts/);
 assert.equal(currentChange({...preview.next,time:'02:00'}),null);
});
test('ingredient records are venue-scoped and flag older and superseded answers',()=>{
 const old=makeIngredientCheck(plan,{dish:'Soup',kind:'cross-contact',date:'2028-01-01',source:'Chef',details:'Separate pan'},'2028-06-01');
 const fresh=makeIngredientCheck(plan,{dish:'soup',kind:'cross-contact',date:'2028-05-01',source:'Manager',details:'Shared oven'},'2028-06-01');
 const records=ingredientHistory([{...plan,ingredientChecks:[old,fresh]}],'CAFE','2028-06-01');
 assert.deepEqual(records.map(x=>[x.source,x.older,x.superseded]),[['Manager',false,false],['Chef',true,true]]);
 assert.deepEqual(ingredientHistory([{...plan,ingredientChecks:[old]}],'Other','2028-06-01'),[]);
});
test('backup health reads valid JSON, rejects invalid links and recognizes SQLite by its header',async()=>{
 assert.equal((await inspectBackupFile(new File([JSON.stringify(backup)],'export.json'))).gatherings,1);
 const invalid={...backup,friends:[]};
 await assert.rejects(inspectBackupFile(new File([JSON.stringify(invalid)],'broken.json')),/Invalid FoodCircle backup/);
 const sqlite=new File(['SQLite format 3\0','bytes'],'renamed');
 const report=await inspectBackupFile(sqlite,async bytes=>{assert.equal(bytes.byteLength,21);return backup});
 assert.equal(report.format,'SQLite');
});

test('portable gathering files omit verification history and targeted pickup changes',()=>{
 const details=makeIngredientCheck(plan,{dish:'Soup',kind:'ingredients',date:'2028-01-01',source:'Private manager',details:'Private notes'},'2028-04-01');
 const updated=previewReschedule({...plan,ingredientChecks:[details]},{...plan,time:'01:00'},[plan]).next;
 const shared=makePackage({...backup,plans:[updated]},'gathering',plan.id);
 assert.equal(shared.payload.plans[0].ingredientChecks,undefined);
 assert.equal(shared.payload.plans[0].lastScheduleChange,undefined);
});
test('reschedule warns about overlapping stops and requires a fresh reply after an offset change',()=>{
 const second={...plan.itinerary[0],id:'second',name:'Coffee',time:'00:45'};
 const withStops={...plan,itinerary:[...plan.itinerary,second]};
 const preview=previewReschedule(withStops,{...withStops,offset:'-05:00'},[withStops]);
 assert.deepEqual(preview.availability,[{id:'a',before:'available',after:'unknown'}]);
 assert.deepEqual(preview.overlaps.map(row=>[row.stop,row.otherStop,row.members]),[['Dessert','Coffee',['a']]]);
});
test('a JSON backup remains readable if renamed with a database extension',async()=>{
 const report=await inspectBackupFile(new File([JSON.stringify(backup)],'renamed.db'));
 assert.equal(report.format,'JSON');
});
