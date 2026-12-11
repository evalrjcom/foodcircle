import {newId,validBackup,validDate,validTime,uniqueLines} from './model.mjs?v=041';
import {scheduleOverlaps,validOffset} from './features.mjs?v=041';
import {dayOfItems} from './toolkit.mjs?v=041';

const stamp=(date,time)=>Date.parse(date+'T'+time+':00Z');
const day=86400000;
const clean=value=>value.trim().normalize('NFKC').toLowerCase();

export function scheduleOf(plan){
 return {date:plan.date,time:plan.time,offset:plan.offset||'',venue:plan.venue.trim()};
}

function moved(date,time,delta){
 const [nextDate,nextTime]=new Date(stamp(date,time)+delta).toISOString().split('T');
 if(!validDate(nextDate))throw Error('The proposed time falls outside the supported date range.');
 return {date:nextDate,time:nextTime.slice(0,5)};
}

function knownAvailability(plan,id,schedule){
 if(plan.responses[id]?.mode==='decline')return 'declined';
 const slot=schedule.date+' '+schedule.time;
 const normalized=value=>typeof value==='string'?value.replace('T',' '):'';
 if(!uniqueLines(plan.slots).some(value=>normalized(value)===slot))return 'unknown';
 const reply=plan.multiAvailability?.[id]??(plan.availability[id]?[plan.availability[id]]:null);
 return !reply?'unknown':reply.some(value=>normalized(value)===slot)?'available':'unavailable';
}

export function previewReschedule(plan,input,plans){
 const before=scheduleOf(plan),after=scheduleOf(input);
 if(!validDate(after.date)||!validTime(after.time)||after.offset&&!validOffset(after.offset)
  ||!after.venue&&plan.mode!=='group')throw Error('Enter a valid date, time, UTC offset and venue.');
 const timeChanged=['date','time','offset'].some(key=>before[key]!==after[key]);
 const venueChanged=clean(before.venue)!==clean(after.venue);
 const venueTextChanged=before.venue!==after.venue;
 if(!timeChanged&&!venueTextChanged)throw Error('Change the time, UTC offset or venue to preview it.');
 const delta=stamp(after.date,after.time)-stamp(before.date,before.time);
 const next={...plan,...after};
 if(venueChanged){next.policy='unknown';delete next.venueDetails}
 // Move stops and entered arrivals by the same venue-local interval.
 if(delta){
  if(plan.itinerary)next.itinerary=plan.itinerary.map(stop=>({...stop,...moved(stop.date,stop.time,delta)}));
  next.responses=Object.fromEntries(Object.entries(plan.responses).map(([id,response])=>{
   if(!response.arrival&&!response.pickupDate)return [id,response];
   const arrival=moved(response.pickupDate||before.date,response.arrival||before.time,delta);
   const shifted={...response,arrival:response.arrival?arrival.time:''};
   if(response.pickupDate||arrival.date!==after.date)shifted.pickupDate=arrival.date;
   return [id,shifted];
  }));
 }
 // A dated poll records local clock time; an offset change needs fresh confirmation.
 const availability=plan.members.map(id=>({
  id,before:knownAvailability(plan,id,before),after:before.offset===after.offset?knownAvailability(plan,id,after):'unknown'
 })).filter(row=>row.before!=='declined'&&row.before!==row.after);
 // Match by ID, since the timeline itself is sorted by deadline.
 const oldPickups=new Map(dayOfItems(plan,id=>id).map(item=>[item.id,item.timing]));
 const pickupChanges=dayOfItems(next,id=>id).map(item=>({
  id:item.id,before:oldPickups.get(item.id),after:item.timing
 })).filter(row=>JSON.stringify(row.before)!==JSON.stringify(row.after));
 next.lastScheduleChange={before,after,pickupChanges};
 return {next,before,after,availability,pickupChanges,overlaps:scheduleOverlaps(next,plans,{includeStops:true}),venueChanged};
}

export function currentChange(plan){
 const change=plan.lastScheduleChange;
 if(!change)return null;
 const current=scheduleOf(plan);
 return Object.keys(current).every(key=>current[key]===change.after[key])?change:null;
}

export function changeCard(plan,{includeSchedule,guestId,instructions}){
 const change=currentChange(plan);
 const lines=[];
 if(includeSchedule&&change){
  const {before,after}=change;
  if(['date','time','offset'].some(key=>before[key]!==after[key])){
   lines.push('Updated time: '+after.date+' '+after.time+(after.offset?' '+after.offset:' (local time)'));
  }
  if(before.venue!==after.venue)lines.push('Updated venue: '+(after.venue||'to be confirmed'));
 }
 if(guestId&&plan.members.includes(guestId)){
  const pickup=change?.pickupChanges.find(row=>row.id===guestId);
  if(pickup){
   const timing=dayOfItems(plan,id=>id).find(row=>row.id===guestId)?.timing;
   lines.push(timing?'Updated pickup timing: order by '+timing.orderBy+', handoff by '+timing.pickupBy+', arrive '+timing.arrival+'.':
    plan.policy!=='yes'?'Pickup timing is pending venue confirmation.':'Pickup timing needs new estimates.');
  }
 }
 if(instructions.trim())lines.push('Pickup instructions: '+instructions.trim());
 if(!lines.length)throw Error('Choose a schedule update or enter pickup instructions to share.');
 return [plan.name,...lines].join('\n');
}

export function makeIngredientCheck(plan,values,today){
 const {dish,kind,date,source,details}=values;
 if(!plan.venue.trim()||!dish.trim()||!source.trim()||!details.trim()||!validDate(date)||date>today
  ||!['ingredients','cross-contact'].includes(kind))throw Error('Enter the dish, source, date and answer from the venue.');
 return {id:newId(),venue:plan.venue.trim(),dish:dish.trim(),kind,date,source:source.trim(),details:details.trim()};
}

export function ingredientHistory(plans,venue,today,query=''){
 const key=clean(venue),search=clean(query);
 if(!key)return [];
 const all=plans.flatMap(plan=>plan.ingredientChecks||[]).reverse()
  .filter(item=>clean(item.venue)===key&&clean(item.dish).includes(search))
  .sort((a,b)=>b.date.localeCompare(a.date));
 const latest=new Set();
 return all.map(item=>{
  const match=clean(item.dish)+'|'+item.kind;
  const superseded=latest.has(match);
  latest.add(match);
  return {...item,superseded,older:stamp(today,'00:00')-stamp(item.date,'00:00')>=90*day};
 });
}

export async function inspectBackupFile(file,readSQLite){
 if(!file?.size||file.size>20*1024*1024)throw Error('Choose a backup up to 20 MB.');
 const header=new Uint8Array(await file.slice(0,16).arrayBuffer());
 // Read the format from the bytes, since downloads can be renamed before import.
 const sqlite=new TextDecoder().decode(header)==='SQLite format 3\0';
 const value=sqlite?await readSQLite(await file.arrayBuffer()):JSON.parse(await file.text());
 if(!validBackup(value))throw Error('Invalid FoodCircle backup.');
 return {value,format:sqlite?'SQLite':'JSON',bytes:file.size,profiles:value.friends.length,circles:value.groups.length,gatherings:value.plans.length};
}
