import {allowedMode,newId,uniqueLines,validDate,validTime} from './model.mjs?v=040';
import {inviteGuest,checkInvitation,makeReply,reviewReply,readShortlist,venueRecord,hostOrder,compareMenus,itineraryCalendar,shoppingItems,dayOfItems,reviewBackup,combineBackup} from './toolkit.mjs?v=040';

export function createToolkit({state,esc,field,select,textArea,title,button,participation,save,render,download,shareFile}){
 let card=null,reply=null,backup=null;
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
 function gathering(id){
  const plan=planFor(id);
  if(!plan)return title('Gathering unavailable','Open a local gathering first.');
  return title('Gathering toolkit',plan.name)+linked(id)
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
 async function read(input,db){
  const selected=input.files?.[0];
  if(!selected)return;
  // Selecting a replacement invalidates the previous preview before any async file read.
  if(input.id==='tool-invite-file')card=null;
  if(input.id==='tool-reply-file')reply=null;
  if(input.id==='tool-backup-file')backup=null;
  try{
   const max=input.id==='tool-backup-file'?20*1024*1024:1024*1024;
   if(selected.size>max)throw Error('This file exceeds the size limit.');
   const isSQLite=input.id==='tool-backup-file'&&/\.(sqlite|db)$/i.test(selected.name);
   const value=isSQLite?await db.importBytes(await selected.arrayBuffer()):JSON.parse(await selected.text());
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
  const [id,stopId]=key.split('|'),plan=planFor(id);
  if(!plan)return;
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
 };
 return {gathering,replyPage,backupPage,comparePage,read,submit,click,clear};
}
