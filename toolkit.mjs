import {allowedMode,calendar,uniqueLines,validBackup,validDate,validTime,newId} from './model.mjs?v=041';
import {pickupPlan} from './exchange.mjs?v=041';
import {menuIdeas,fairness} from './engines.mjs?v=041';

const invitationFormat='foodcircle-invitation';
const replyFormat='foodcircle-reply';
const options=plan=>uniqueLines(plan.slots);
const dayKey=plan=>[plan.date,plan.time,plan.offset||'',plan.venue].join('\n');
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id);
const text=(value,max=1000)=>typeof value==='string'&&value.length<=max;
const textList=(value,max=100)=>Array.isArray(value)&&value.length<=max&&new Set(value).size===value.length&&value.every(item=>text(item));

export function inviteGuest(plan,friend){
 if(!plan.members.includes(friend?.id))throw Error('Choose an invited guest.');
 return checkInvitation({
  format:invitationFormat,version:1,planId:plan.id,guestId:friend.id,guest:friend.name,
  name:plan.name,venue:plan.venue,date:plan.date,time:plan.time,offset:plan.offset||'',policy:plan.policy,slots:options(plan)
 });
}

export function checkInvitation(invite){
 if(invite?.format!==invitationFormat||invite.version!==1||!safeId(invite.planId)||!safeId(invite.guestId)
  ||!text(invite.guest)||!text(invite.name)||!text(invite.venue)||!validDate(invite.date)||!validTime(invite.time)
  ||!text(invite.offset,6)||!['unknown','yes','no'].includes(invite.policy)||!textList(invite.slots)){
  throw Error('Invalid gathering invitation.');
 }
 return invite;
}

export function makeReply(invite,{slots,mode,food,arrival,notes}){
 checkInvitation(invite);
 if(!textList(slots)||slots.some(slot=>!invite.slots.includes(slot))||!allowedMode(mode,invite.policy)
  ||!text(food)||!text(notes)||(arrival!==''&&!validTime(arrival)))throw Error('Check the availability and meal fields.');
 return {format:replyFormat,version:1,planId:invite.planId,guestId:invite.guestId,event:dayKey(invite),
  slots,meal:{mode,food:food.trim(),arrival,notes:notes.trim()}};
}

export function reviewReply(plan,reply){
 if(!plan||reply?.format!==replyFormat||reply.version!==1||reply.planId!==plan?.id||!plan.members.includes(reply.guestId)){
  throw Error('This reply does not match an invited guest in a local gathering.');
 }
 if(reply.event!==dayKey(plan))throw Error('The gathering time or venue changed. Send a fresh invitation.');
 // Validate against the current choices and permissions. Never accept extra guest-supplied fields.
 const checked=makeReply(inviteGuest(plan,{id:reply.guestId,name:'Guest'}),{
  slots:reply.slots,mode:reply.meal?.mode,food:reply.meal?.food,arrival:reply.meal?.arrival,notes:reply.meal?.notes
 });
 const {guestId,slots,meal}=checked;
 return {...plan,responses:{...plan.responses,[guestId]:{...plan.responses[guestId],...meal}},
  multiAvailability:{...plan.multiAvailability,[guestId]:slots}};
}

export function readShortlist(value){
 if(value?.format!=='foodcircle-shortlist'||value.version!==1||!text(value.name)||!textList(value.choices)
  ||value.choices.some(choice=>!choice.trim()||/[\r\n]/.test(choice)))throw Error('Invalid restaurant shortlist.');
 return value;
}

export function venueRecord(plans,venue,exclude){
 const key=venue.trim().toLowerCase();
 if(!key)return null;
 return plans.filter(p=>p.id!==exclude&&p.venue.trim().toLowerCase()===key&&p.venueDetails)
  .sort((a,b)=>b.venueDetails.date.localeCompare(a.venueDetails.date)||b.date.localeCompare(a.date))[0]||null;
}

export function hostOrder(friends,plans,today=new Date().toISOString().slice(0,10)){
 return friends.filter(f=>f.hostVolunteer==='yes').map(friend=>{
  const hosted=plans.filter(p=>p.hostId===friend.id&&p.date<today);
  return {friend,count:hosted.length,last:hosted.map(p=>p.date).sort().pop()||''};
 }).sort((a,b)=>a.count-b.count||a.last.localeCompare(b.last)||a.friend.name.localeCompare(b.friend.name));
}

export function repeatGathering(plan,date){
 if(!validDate(date))throw Error('Enter a valid repeat date.');
 const start=Date.parse(plan.date+'T00:00Z'),next=Date.parse(date+'T00:00Z');
 // Keep the itinerary's relative dates and reseat all prior attendance and votes.
 const itinerary=(plan.itinerary||[]).map(stop=>{
  const shifted=new Date(Date.parse(stop.date+'T00:00Z')+next-start).toISOString().split('T')[0];
  if(!validDate(shifted))throw Error('The repeat date puts an itinerary stop outside the supported calendar range.');
  return {...stop,date:shifted};
 });
 const {ingredientChecks,lastScheduleChange,...template}=plan;
 return {...template,id:newId(),date,offset:'',policy:'unknown',slots:'',itinerary,hostId:'',
  responses:{},votes:{},availability:{},feedback:{},multiAvailability:{},shoppingDone:[]};
}

export function compareMenus(plans,friends,history){
 const weights=new Map(friends.map(friend=>{
  const {average}=fairness(friend,history);
  return [friend.id,average===null?1:1+(5-average)/4];
 }));
 return plans.map(plan=>{
  const guests=friends.map(friend=>{
   const ideas=menuIdeas(friend,plan.menu,friend.mood,Infinity);
   const budget=ideas.filter(dish=>dish.price!==null);
   const matches=budget.filter(dish=>dish.score>0);
   return {friend,ideas:budget.slice(0,3),unpriced:ideas.length-budget.length,match:matches.length>0};
  });
  const fit=guests.reduce((score,guest)=>score+(guest.match?weights.get(guest.friend.id):0),0);
  return {plan,guests,fit};
 }).sort((a,b)=>b.fit-a.fit);
}

export function itineraryCalendar(plan,now){
 const events=plan.mode==='progressive'&&plan.itinerary?.length?plan.itinerary.map(stop=>({
  ...plan,...stop,id:plan.id+'-'+stop.id,name:plan.name+' — '+stop.name,venue:stop.address
 })): [plan];
 const calendars=events.map(event=>calendar(event,now));
 const marker='BEGIN:VEVENT\r\n';
 return calendars[0].split(marker)[0]+calendars.map(ics=>ics.slice(ics.indexOf(marker),ics.lastIndexOf('END:VCALENDAR\r\n'))).join('')+'END:VCALENDAR\r\n';
}

export function shoppingItems(plan,person){
 const dishes=plan.policy==='yes'?plan.members.flatMap(id=>{
  const meal=plan.responses[id];
  return meal?.mode==='share'&&meal.food.trim()?[{key:'dish:'+id+':'+meal.food.trim(),
   label:meal.food.trim()+' · '+person(id)+(meal.servings?' · '+meal.servings+' servings':'')}]:[];
 }):[];
 return [...dishes,...uniqueLines(plan.supplies).map(item=>({key:'supply:'+item,label:item}))];
}

export function dayOfItems(plan,person){
 return plan.members.map(id=>{
  const meal=plan.responses[id], valid=allowedMode(meal?.mode,plan.policy);
  const arrival=valid&&meal.arrival?meal.arrival:plan.time;
  const timing=valid&&['bring','delivery'].includes(meal.mode)&&meal.travel&&meal.prep
   ?pickupPlan(meal.pickupDate||plan.date,arrival,Number(meal.travel),Number(meal.prep)):null;
  return {id,name:person(id),mode:valid?meal.mode:'',food:valid?meal.food:'',arrival,timing,picker:valid?meal.picker:''};
 }).sort((a,b)=>(a.timing?.orderBy||'9999').localeCompare(b.timing?.orderBy||'9999')||a.arrival.localeCompare(b.arrival));
}

const collections=['friends','groups','plans'];
// Compare data structurally so JSON key order cannot turn an identical record into a conflict.
function equal(a,b){
 // Backups may carry deeply nested future fields. Compare with an explicit stack.
 const pending=[[a,b]];
 while(pending.length){
  const [left,right]=pending.pop();
  if(left===right)continue;
  if(!left||!right||typeof left!=='object'||typeof right!=='object'||Array.isArray(left)!==Array.isArray(right))return false;
  const keys=Object.keys(left);
  if(keys.length!==Object.keys(right).length)return false;
  for(const key of keys){
   if(!Object.prototype.hasOwnProperty.call(right,key))return false;
   pending.push([left[key],right[key]]);
  }
 }
 return true;
}

export function reviewBackup(local,incoming){
 if(!validBackup(local)||!validBackup(incoming))throw Error('Invalid FoodCircle backup.');
 return collections.flatMap(collection=>{
  const current=new Map(local[collection].map(record=>[record.id,record]));
  return incoming[collection].map(record=>{
   const previous=current.get(record.id);
   return {collection,record,previous,status:!previous?'new':equal(record,previous)?'duplicate':'conflict'};
  });
 });
}

export function combineBackup(local,incoming,replaceKeys){
 const entries=reviewBackup(local,incoming);
 const selected=new Set(replaceKeys);
 const combined={...local};
 for(const collection of collections){
  const items=new Map(local[collection].map(record=>[record.id,record]));
  for(const {record,status} of entries.filter(entry=>entry.collection===collection)){
   if(status==='new'||status==='conflict'&&selected.has(collection+':'+record.id))items.set(record.id,record);
  }
  combined[collection]=[...items.values()];
 }
 if(!validBackup(combined))throw Error('Merged records exceed the local limits or contain invalid references.');
 return combined;
}
