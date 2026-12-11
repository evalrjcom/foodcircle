import {allowedMode,newId,uniqueLines,validDate,validTime} from './model.mjs?v=041';
import {inviteGuest,checkInvitation,makeReply,reviewReply,readShortlist,venueRecord,hostOrder,compareMenus,itineraryCalendar,shoppingItems,dayOfItems,reviewBackup,combineBackup} from './toolkit.mjs?v=041';
import {previewReschedule,scheduleOf,currentChange,changeCard,makeIngredientCheck,ingredientHistory,inspectBackupFile} from './planning.mjs?v=041';
import {inspectSQLiteBackup,runMainBenchmark} from './db-client.mjs?v=041';

export function createToolkit({state,esc,field,select,textArea,title,button,participation,save,render,download,shareFile,localDate}){
 let card=null,reply=null,backup=null,rescheduleDraft=null,rescheduleResult=null,benchmarkResult=null;
 const person=(id)=>state().friends.find(friend=>friend.id===id)?.name||'Guest';
 const planFor=id=>state().plans.find(plan=>plan.id===id);
 const panel=(heading,body)=>'<section class="card"><h2>'+esc(heading)+'</h2>'+body+'</section>';
 const check=(name,value,label,selected=false)=>'<label class="check"><input type="checkbox" name="'+name+'" value="'+esc(value)+'" '+(selected?'checked':'')+'>'+esc(label)+'</label>';
 const file=(id,label,accept='.json,application/json')=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" type="file" accept="'+accept+'">';
 const form=(type,id,body,label)=>'<form data-toolkit="'+type+'" data-id="'+esc(id)+'">'+body+'<button>'+label+'</button></form>';
 const opt=(id,label)=>[id,label];
 const linked=id=>'<a href="#plan/'+esc(id)+'">Back to gathering</a>';
 const log=(name,value)=>'<p><b>'+esc(name)+'</b> '+esc(value)+'</p>';
 const localSave=async updated=>{
  if(!await save({...state(),plans:state().plans.map(p=>p.id===updated.id?updated:p)}))return;
  render();
 };
 const pickupSummary=g=>g.timing
  ?' · order by '+g.timing.orderBy+(g.mode==='delivery'?' · dispatch by ':' · pick up by ')+g.timing.pickupBy
  :'';
 const guestsText=(plan,includeMeals)=>dayOfItems(plan,person).map(g=>{
  const mode=participation.find(([value])=>value===g.mode)?.[1]||'Decision needed';
  return g.name+' · '+mode+(includeMeals?(g.food?' · '+g.food:'')+(g.mode&&g.mode!=='decline'?' · arrival '+g.arrival:'')+pickupSummary(g)+(g.picker?' · pickup contact '+g.picker:''):'');
 });
 function checklist(plan){
  const items=shoppingItems(plan,person);
  return panel('Potluck shopping checklist',form('shopping',plan.id,
   textArea('supplies','Supplies and serving items, one per line',plan.supplies)
   +items.map(item=>check('done',item.key,item.label,plan.shoppingDone?.includes(item.key))).join(''),
   'Save shopping checklist'));
 }
 function itinerary(plan){
  const stops=plan.itinerary||[];
  const itineraryForm=(stop={})=>form('stop',plan.id,
   '<input type="hidden" name="stopId" value="'+esc(stop.id)+'">'
   +field('stopName','Stop name',stop.name,'text','required maxlength="160"')
   +field('address','Stop address',stop.address,'text','required maxlength="400"')
   +field('date','Stop date',stop.date||plan.date,'date','required')
   +field('time','Arrival time',stop.time||plan.time,'time','required')
   +field('duration','Minutes at stop',stop.duration||45,'number','required min="15" max="1440"')
   +'<fieldset><legend>Attendees at this stop</legend>'
   +plan.members.map(id=>check('attendees',id,person(id),(stop.attendees||plan.members).includes(id))).join('')
   +'</fieldset>',stop.id?'Save stop':'Add stop');
  return panel('Progressive dinner itinerary',stops.map(stop=>'<details><summary>'+esc(stop.date+' '+stop.time+' · '+stop.name+' · '+stop.address)+'</summary>'
   +log('Attendees',stop.attendees.map(person).join(', ')||'None selected')+itineraryForm(stop)+button('Remove stop','tool-remove-stop',plan.id+'|'+stop.id)+'</details>').join('')
   +'<details><summary>Add a stop</summary>'+itineraryForm()+'</details>'
   +(stops.length?button('Export itinerary calendar','tool-calendar',plan.id):''));
 }
 function venue(plan){
  const previous=venueRecord(state().plans,plan.venue,plan.id);
  const notes=plan.venueDetails||previous?.venueDetails||{};
  return panel('Venue notes',(!plan.venueDetails&&previous?'<p>Previous details from '+esc(previous.name)+'. Reconfirm before the gathering.</p>':'')
   +form('venue',plan.id,field('date','Last confirmed date',notes.date,'date','required')
   +field('confirmedBy','Confirmed by',notes.confirmedBy,'text','required maxlength="160"')
   +textArea('outsideFood','Outside food rules',notes.outsideFood)+textArea('accessibility','Accessibility',notes.accessibility)
   +textArea('parking','Parking and arrival',notes.parking),'Save venue notes'));
 }
 function rotation(plan){
  const candidates=hostOrder(state().friends.filter(friend=>plan.members.includes(friend.id)),state().plans);
  const current=plan.hostId&&!candidates.some(({friend})=>friend.id===plan.hostId)?[opt(plan.hostId,person(plan.hostId))]:[];
  return panel('Host rotation',(candidates.length
   ?'<p>Next suggested host is <b>'+esc(candidates[0].friend.name)+'</b>. Volunteers with fewer past gatherings go first.</p>'
   :'<p>Friends can volunteer from their Food Passport.</p>')
   +form('host',plan.id,select('host','Assign host',[opt('','Choose later'),...current,
    ...candidates.map(({friend,count})=>opt(friend.id,friend.name+' · '+count+' hosted'))],plan.hostId),'Save host'));
 }
 function reschedulePage(id){
  const plan=planFor(id);
  if(!plan)return title('Gathering unavailable','Open a local gathering first.');
  const draft=rescheduleDraft?.id===id?rescheduleDraft.values:scheduleOf(plan);
  const result=rescheduleResult;
  const availability=result?.availability.map(row=>log(person(row.id),row.before+' → '+row.after)).join('');
  const overlap=result?.overlaps.map(row=>log(row.stop,'overlaps '+row.other.name+(row.otherStop===row.other.name?'':' · '+row.otherStop)+' for '+row.members.map(person).join(', '))).join('');
  const timing=value=>value?'order '+value.orderBy+' · handoff '+value.pickupBy+' · arrive '+value.arrival:'pending';
  const pickup=result?.pickupChanges.map(row=>log(person(row.id),timing(row.before)+' → '+timing(row.after))).join('');
  return title('Preview a reschedule',plan.name)+linked(id)+form('reschedule',id,
   field('date','New date',draft.date,'date','required')+field('time','New time',draft.time,'time','required')
   +field('offset','UTC offset (optional)',draft.offset,'text','placeholder="−08:00" maxlength="6"')+field('venue','New venue',draft.venue),'Preview changes')
   +(result?.next.id===id?'<div id="reschedule-preview">'+panel('Impact preview',
    log('Proposed schedule',result.after.date+' '+result.after.time+' '+(result.after.offset||'local time')+' · '+(result.after.venue||'Venue undecided'))
    +(result.next.mode==='progressive'&&result.next.itinerary?.length?'<h3>Proposed stops</h3>'
     +result.next.itinerary.map(stop=>log(stop.name,stop.date+' '+stop.time)).join(''):'')
    +'<h3>Guest availability</h3>'+(availability||'<p>No known availability changes.</p>')
    +'<h3>Overlaps at the proposed time</h3>'+(overlap||'<p>No recorded overlaps.</p>')
    +'<h3>Pickup deadlines</h3>'+(pickup||'<p>No recorded pickup deadlines change.</p>')
    +(result.venueChanged?'<p class="warning">Reconfirm outside-food permissions at the new venue.</p>':'')
    +button('Apply reschedule','tool-reschedule',id))+'</div>':'');
 }
 function ingredientsPage(id){
  const plan=planFor(id);
  if(!plan)return title('Gathering unavailable','Open a local gathering first.');
  const today=localDate();
  const records=ingredientHistory(state().plans,plan.venue,today);
  return title('Ingredient verification history',plan.venue||'Set a venue to document ingredient answers.')+linked(id)
   +'<p>Record the venue’s answer and reconfirm ingredients and cross-contact before ordering. Entries 90 days old are flagged for review.</p>'
   +(plan.venue.trim()?form('ingredient',id,field('dish','Dish',undefined,'text','required maxlength="160"')
    +select('kind','Question',[opt('ingredients','Ingredients'),opt('cross-contact','Cross-contact')],'ingredients')
    +field('date','Date confirmed',today,'date','required max="'+today+'"')
    +field('source','Venue contact or source',undefined,'text','required maxlength="200"')
    +textArea('details','Venue’s answer'),'Save verification'):'')
   +records.map(item=>panel(item.dish+' · '+(item.kind==='cross-contact'?'Cross-contact':'Ingredients'),
    log('Recorded',item.date+' · '+item.source)+log('Answer',item.details)
    +(item.older?'<p class="warning">Older confirmation. Reconfirm with the venue.</p>':'')
    +(item.superseded?'<p>Newer answer recorded for this dish and question.</p>':'')
    +(plan.ingredientChecks?.some(row=>row.id===item.id)?button('Remove verification','tool-remove-ingredient',id+'|'+item.id):'')
   )).join('');
 }
 function changeForm(plan){
  const change=currentChange(plan);
  const recipients=(change?.pickupChanges||[]).filter(row=>plan.members.includes(row.id));
  return panel('What changed card',form('change-card',plan.id,
   (change?check('schedule','yes','Include changed time or venue',true):'<p>Apply a reschedule to include its time or venue changes.</p>')
   +(recipients.length?select('guest','Include pickup deadline for',[opt('','Nobody'),...recipients.map(row=>opt(row.id,person(row.id)))],''):'')
   +textArea('instructions','Updated pickup instructions'),'Share change card'));
 }
 function healthPage(){
  return title('Backup health check','Check whether a FoodCircle backup can be opened and its records read.')
   +file('tool-health-file','Choose a JSON or SQLite backup to check','.json,.sqlite,.sqlite3,.db')
   +'<div id="backup-health-result" role="status"></div><p><a href="#merge">Open backup merge</a></p>';
 }
 function benchmarkPage(){
  return title('Save speed benchmark','Measure SQLite encoding and IndexedDB writes on this device using a temporary database and synthetic gatherings.')
   +form('benchmark','',select('size','Fixture size',[['100','100 gatherings'],['350','350 gatherings'],['800','800 gatherings']],'350'),'Run benchmark')
   +'<p>Keep FoodCircle open until the run finishes. Main-thread SQLite is measured.</p><div id="benchmark-result" role="status"></div>';
 }
 function gathering(id){
  const plan=planFor(id);
  if(!plan)return title('Gathering unavailable','Open a local gathering first.');
  return title('Gathering toolkit',plan.name)+linked(id)
   +'<p><a href="#reschedule/'+esc(id)+'">Preview a reschedule</a> · <a href="#ingredients/'+esc(id)+'">Ingredient verification history</a></p>'
   +changeForm(plan)
   +panel('Guest reply cards',form('invite',id,select('guest','Guest',plan.members.map(id=>opt(id,person(id))),''),'Share guest invitation')
    +'<p>Guests open the file under Guest reply cards and return a reply file for your review.</p><a href="#reply">Open or review a reply card</a>')
   +panel('Day-of checklist',guestsText(plan,true).map(line=>'<p>'+esc(line)+'</p>').join('')
    +button('Share day-of summary','tool-summary',id))
   +venue(plan)+rotation(plan)+(plan.mode==='potluck'?checklist(plan):'')+(plan.mode==='progressive'?itinerary(plan):'')
   +panel('Restaurant shortlist',form('shortlist',id,
    textArea('shortlist','Restaurants or cuisines, one per line',plan.choices),'Save shortlist')
    +'<a href="#compare/'+esc(id)+'">Compare saved menus</a> '+button('Share shortlist','tool-shortlist',id)+file('tool-shortlist-file','Open a shared shortlist')+'<p id="tool-shortlist-status" role="status"></p>');
 }
 function replyPage(){
  const invite=card?panel('Reply to '+card.name,log('Guest',card.guest)+log('Venue',card.venue)
   +log('Scheduled',card.date+' '+card.time+' '+card.offset)+form('reply','',
    '<fieldset><legend>Available times</legend>'+card.slots.map(slot=>check('slots',slot,slot)).join('')+'</fieldset>'
    +select('mealMode','Meal plan',participation.filter(([mode])=>allowedMode(mode,card.policy)),'venue')
    +field('food','Dish or order')
    +field('arrival','Estimated arrival','','time')+textArea('notes','Notes for host'),'Share reply file')):'';
  let reviewed='';
  if(reply){
   const plan=planFor(reply.planId);
   let after;
   try{after=reviewReply(plan,reply)}catch(error){reply=null;return title('Guest reply cards',error.message)+file('tool-reply-file','Review a guest reply')}
   const previous=plan.responses[reply.guestId];
   const next=after.responses[reply.guestId];
   reviewed=panel('Review reply for '+person(reply.guestId),log('Gathering',plan.name)
    +log('Existing meal',previous?[previous.mode,previous.food,previous.arrival,previous.notes].filter(Boolean).join(' · '):'None')+log('Existing available times',(plan.multiAvailability?.[reply.guestId]||[plan.availability[reply.guestId]]).filter(Boolean).join(', ')||'None')
    +log('Reply meal',next.mode+' '+next.food)+log('Arrival',next.arrival)+log('Notes',next.notes)
    +log('Available times',reply.slots.join(', ')||'None selected')+button('Apply guest reply','tool-apply-reply',plan.id));
  }
  return title('Guest reply cards','Exchange availability and meal decisions by file.')
   +file('tool-invite-file','Open a guest invitation')+file('tool-reply-file','Review a guest reply')+invite+reviewed;
 }
 function backupPage(){
  let preview='';
  if(backup){
   const entries=reviewBackup(state(),backup);
   const counts=['new','duplicate','conflict'].map(status=>entries.filter(entry=>entry.status===status).length+' '+status).join(' · ');
   preview=panel('Backup preview','<p>'+esc(counts)+'</p>'+form('merge','',entries.filter(entry=>entry.status!=='duplicate').map(entry=>{
    const {record,collection,previous,status}=entry;
    const key=collection+':'+record.id;
    return status==='new'?log('New '+collection,record.name):
     '<details><summary>'+esc(collection+' · '+record.name)+'</summary>'
     +log('Local version',JSON.stringify(previous))+log('Backup version',JSON.stringify(record))+check('replace',key,'Use this backup version')+'</details>';
   }).join(''),'Merge selected records'));
  }
  return title('Merge a backup','New records are added. For conflicts, choose the version to keep.')
   +file('tool-backup-file','Choose a FoodCircle JSON or SQLite backup','.json,.sqlite,.db')+preview;
 }
 function comparePage(id){
  const plan=planFor(id);
  const menus=state().plans.filter(p=>p.venue&&p.menu);
  return title('Compare saved menus','Compare recorded menu prices and preference matches. Confirm prices and ingredients with each venue.')
   +(plan?linked(plan.id):'')
   +(menus.length?form('compare',id||'',menus.map(m=>check('menus',m.id,m.venue+' · '+m.name,m.id===id)).join('')
    +(plan?'':'<fieldset><legend>Friends</legend>'+state().friends.map(f=>check('members',f.id,f.name,true)).join('')+'</fieldset>')
    , 'Compare restaurants'):'<p>Add menus to gatherings to compare them here.</p>')
   +'<div id="tool-results" aria-live="polite"></div>';
 }
 async function read(input){
  const selected=input.files?.[0];
  if(input.id==='tool-health-file'){
   const output=document.querySelector('#backup-health-result');
   output.textContent=selected?'Checking backup…':'';
   if(!selected)return;
   try{
    const info=await inspectBackupFile(selected,inspectSQLiteBackup);
    if(input.isConnected&&input.files?.[0]===selected)output.textContent=info.format+' backup is readable. '
     +info.profiles+' profiles · '+info.circles+' circles · '+info.gatherings+' gatherings · '+info.bytes.toLocaleString()+' bytes.';
   }catch(error){
    if(input.isConnected&&input.files?.[0]===selected)output.textContent='Backup could not be read: '+error.message;
   }
   return;
  }
  if(!selected)return;
  // Selecting a replacement invalidates the previous preview before any async file read.
  if(input.id==='tool-invite-file')card=null;
  if(input.id==='tool-reply-file')reply=null;
  if(input.id==='tool-backup-file')backup=null;
  try{
   const max=input.id==='tool-backup-file'?20*1024*1024:1024*1024;
   if(selected.size>max)throw Error('This file exceeds the size limit.');
   const value=input.id==='tool-backup-file'?(await inspectBackupFile(selected,inspectSQLiteBackup)).value:JSON.parse(await selected.text());
   if(!input.isConnected||input.files?.[0]!==selected)return;
   if(input.id==='tool-shortlist-file'){
    const incoming=readShortlist(value);
    const draft=input.closest('section').querySelector('textarea[name=shortlist]');
    draft.value=uniqueLines([draft.value,...incoming.choices].join('\n')).join('\n');
    document.querySelector('#tool-shortlist-status').textContent='Added suggestions from '+incoming.name+'. Review and save the shortlist.';
    return;
   }
   if(input.id==='tool-invite-file')card=checkInvitation(value);
   if(input.id==='tool-reply-file'){reviewReply(planFor(value?.planId),value);reply=value}
   if(input.id==='tool-backup-file'){reviewBackup(state(),value);backup=value}
  }catch(error){
   if(!input.isConnected||input.files?.[0]!==selected)return;
   if(input.id!=='tool-shortlist-file')render();
   throw error;
  }
  render();
 }
 async function submit(formNode){
  const data=new FormData(formNode),v=Object.fromEntries(data);
  const original=planFor(formNode.dataset.id),plan=original?JSON.parse(JSON.stringify(original)):null;
  switch(formNode.dataset.toolkit){
   case 'reschedule':
    invalidateReschedule();
    rescheduleDraft={id:plan.id,values:v};
    rescheduleResult=previewReschedule(plan,v,state().plans);
    render();
    return;
   case 'ingredient':{
    const checks=plan.ingredientChecks||[];
    if(checks.length>=300)throw Error('This gathering has reached 300 verification entries.');
    plan.ingredientChecks=[...checks,makeIngredientCheck(plan,v,localDate())];
    break;
   }
   case 'change-card':
    await shareFile('foodcircle-update.txt',changeCard(plan,{includeSchedule:v.schedule==='yes',guestId:v.guest,instructions:v.instructions}),'text/plain');
    return;
   case 'benchmark':{
    const output=document.querySelector('#benchmark-result');
    output.textContent='Running benchmark…';
    benchmarkResult=null;
    try{
     const result=await runMainBenchmark(Number(v.size));
     if(!output.isConnected)return;
     const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
     const encode=median(result.samples.map(row=>row.encodeMs));
     const commit=median(result.samples.map(row=>row.commitMs));
     const total=median(result.samples.map(row=>row.encodeMs+row.commitMs));
     benchmarkResult=result;
     output.innerHTML=log('Median save',total.toFixed(1)+' ms across 5 writes')
      +log('Phases',encode.toFixed(1)+' ms encoding · '+commit.toFixed(1)+' ms IndexedDB')
      +log('Database image',result.bytes.toLocaleString()+' bytes')
      +button('Download timing report','tool-benchmark-report');
    }catch(error){if(output.isConnected)output.textContent='Benchmark failed: '+error.message}
    return;
   }
   case 'compare':{
    const ids=new Set(data.getAll('menus')),people=new Set(plan?.members||data.getAll('members'));
    const rows=compareMenus(state().plans.filter(p=>ids.has(p.id)),state().friends.filter(f=>people.has(f.id)),state().plans);
    if(!rows.length||!people.size)throw Error('Select menus and friends to compare.');
    document.querySelector('#tool-results').innerHTML=rows.map(({plan,guests})=>panel(plan.venue,
     log('Venue rules',plan.policy==='unknown'?'Unconfirmed':plan.policy==='yes'?'Outside food allowed':'Outside food prohibited')
     +guests.map(({friend,ideas,unpriced})=>log(friend.name,ideas.map(d=>d.name+' $'+d.price.toFixed(2)).join(', ')
      +(unpriced?' · '+unpriced+' matches with missing prices':'')||'No eligible priced dishes')).join(''))).join('');
    return;
   }
   case 'reply':
    await shareFile('foodcircle-reply.json',JSON.stringify(makeReply(card,{...v,mode:v.mealMode,slots:data.getAll('slots')})));
    return;
   case 'invite':{
    const friend=state().friends.find(f=>f.id===v.guest);
    await shareFile('foodcircle-invitation.json',JSON.stringify(inviteGuest(plan,friend)));
    return;
   }
   case 'merge':{
    if(!backup||!confirm('Add new records and apply the selected conflict choices?'))return;
    const next=combineBackup(state(),backup,data.getAll('replace'));
    if(!await save(next))return;
    backup=null;
    render();
    return;
   }
   case 'host':
    if(v.host&&!plan.members.includes(v.host))throw Error('Choose an invited host.');
    plan.hostId=v.host;
    break;
   case 'venue':
    if(!plan.venue.trim()||!validDate(v.date)||!v.confirmedBy.trim())throw Error('Set a venue, confirmation date and contact.');
    plan.venueDetails=v;
    break;
   case 'shortlist':
    plan.choices=uniqueLines(v.shortlist).join('\n');
    for(const id of Object.keys(plan.votes))if(!uniqueLines(plan.choices).includes(plan.votes[id]))delete plan.votes[id];
    break;
   case 'shopping':
    plan.supplies=v.supplies;
    plan.shoppingDone=shoppingItems(plan,person).filter(item=>data.getAll('done').includes(item.key)).map(item=>item.key);
    break;
   case 'stop':{
    if(!validDate(v.date)||!validTime(v.time)||!v.stopName.trim()||!v.address.trim()
     ||!Number.isInteger(Number(v.duration))||Number(v.duration)<15||Number(v.duration)>1440)throw Error('Enter a valid stop.');
    const stops=plan.itinerary||[];
    if(!v.stopId&&stops.length>=30)throw Error('A gathering can have up to 30 stops.');
    const stop={id:v.stopId||newId(),name:v.stopName.trim(),address:v.address.trim(),date:v.date,time:v.time,
     duration:Number(v.duration),attendees:plan.members.filter(id=>data.getAll('attendees').includes(id))};
    plan.itinerary=[...stops.filter(s=>s.id!==stop.id),stop].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    break;
   }
  }
  await localSave(plan);
 }
 async function click(action,key){
  if(action==='tool-benchmark-report'){
   if(benchmarkResult)download('foodcircle-save-benchmark.json',JSON.stringify(benchmarkResult,null,2),'application/json');
   return;
  }
  const [id,stopId]=key.split('|'),plan=planFor(id);
  if(!plan)return;
  if(action==='tool-reschedule'){
   if(rescheduleResult?.next.id!==id)return;
   const preview=previewReschedule(plan,rescheduleDraft.values,state().plans);
   if(!await save({...state(),plans:state().plans.map(p=>p.id===id?preview.next:p)}))return;
   if(location.hash==='#reschedule/'+id)location.hash='toolkit/'+id;
   return;
  }
  if(action==='tool-remove-ingredient'){
   if(!confirm('Remove this verification entry?'))return;
   await localSave({...plan,ingredientChecks:(plan.ingredientChecks||[]).filter(row=>row.id!==stopId)});
   return;
  }
  if(action==='tool-apply-reply'){
   if(!reply||!confirm('Apply this guest reply to the local gathering?'))return;
   const updated=reviewReply(plan,reply);
   if(!await save({...state(),plans:state().plans.map(p=>p.id===id?updated:p)}))return;
   reply=null;
   render();
   return;
  }
  if(action==='tool-remove-stop'){
   if(!confirm('Remove this stop from the itinerary?'))return;
   await localSave({...plan,itinerary:plan.itinerary.filter(stop=>stop.id!==stopId)});
   return;
  }
  if(action==='tool-calendar'){download('foodcircle-itinerary.ics',itineraryCalendar(plan),'text/calendar');return}
  if(action==='tool-shortlist'){
   const shortlist=readShortlist({format:'foodcircle-shortlist',version:1,name:plan.name,choices:uniqueLines(plan.choices)});
   await shareFile('foodcircle-shortlist.json',JSON.stringify(shortlist));
   return;
  }
  if(action==='tool-summary'){
   if(!confirm('Share guest names, meal plans and pickup contacts with permission?'))return;
   await shareFile('foodcircle-day-of.txt',[
    plan.name,plan.venue,plan.date+' '+plan.time+' '+(plan.offset||''),
    ...(plan.mode==='progressive'?(plan.itinerary||[]).map(stop=>stop.date+' '+stop.time+' · '+stop.name+' · '+stop.address+' · '+stop.attendees.map(person).join(', ')):[]),
    ...guestsText(plan,true)
   ].filter(Boolean).join('\n'),'text/plain');
  }
 }
 const clear=page=>{
  if(page!=='reply'){card=null;reply=null}
  if(page!=='merge')backup=null;
  if(page!=='reschedule'){rescheduleDraft=null;rescheduleResult=null}
  if(page!=='benchmark')benchmarkResult=null;
 };
 const prepareReschedule=(id,values)=>{rescheduleDraft={id,values};rescheduleResult=null};
 const invalidateReschedule=()=>{
  rescheduleResult=null;
  document.querySelector('#reschedule-preview')?.remove();
 };
 return {gathering,replyPage,backupPage,comparePage,reschedulePage,ingredientsPage,healthPage,benchmarkPage,prepareReschedule,invalidateReschedule,read,submit,click,clear};
}
