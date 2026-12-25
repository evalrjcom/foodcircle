import {inspectBackupFile} from './planning.mjs?v=042';
import {createToolkit} from './toolkit-ui.mjs?v=042';
import {repeatGathering,itineraryCalendar} from './toolkit.mjs?v=042';
import {openStoreAdapter} from './store-adapter.mjs?v=042';
import {recognizeMenu,passportCode,passportFromCode,drawPassportQR,datedSlot,restaurantHistory} from './local-tools.mjs?v=042';
import {validBackup,validDate,validTime,allowedMode,calendar,pruneVotes,upcoming,newId,uniqueLines} from './model.mjs?v=042';
import {WorkerStore,openMainStore,preferMainThread,withDeadline,inspectSQLiteBackup} from './db-client.mjs?v=042';
import {normalizeMenuText} from './menu-import.mjs?v=042';
import {makePackage,inspectPackage,mergePackage,pickupPlan} from './exchange.mjs?v=042';
import {tasteDNA,foodRescue,fairRanking,scheduleOptions,validOffset,eventTime,conflicts,splitExpenses,discoveries,concierge,roulette,cuisines,learnedDishes,personalizedIdeas,passportSummary} from './features.mjs?v=042';
import {menuIdeas,venueRanking,coordination,fairness} from './engines.mjs?v=042';
export async function start(){
const KEY='foodcircle-v1';
let store,dbMode='Unavailable',startupError=''; // Same database regardless of processing mode.
const $=s=>document.querySelector(s), app=$('#app');
const id=newId;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=v=>String(v||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
const demo=()=>({version:1,friends:[{id:id(),name:'Alex',likes:'pizza,japanese,mexican',avoid:'',diet:'',allergy:'',budget:30},{id:id(),name:'Sarah',likes:'italian,japanese',avoid:'',diet:'vegetarian',allergy:'',budget:25},{id:id(),name:'Jordan',likes:'mexican,korean',avoid:'pizza',diet:'',allergy:'peanuts',budget:20}],groups:[],plans:[]});
// Validate persisted data before rendering; preserve damaged storage.
let state={version:1,friends:[],groups:[],plans:[]}, blocked=false,busy=false,legacyRaw=null,dbInfo={bytes:0,tables:8,integrity:'Not checked'};
app.setAttribute('aria-busy','true');
if(window.foodcircleBoot)window.foodcircleBoot.status('Opening local SQLite database…');else app.textContent='Opening local SQLite database…';
// Migrate only after validation; retain original legacy storage as a recovery backup.
try{
 let n,opened=false;
 // Main-thread SQLite is the reliable default; the experimental worker is explicitly opt-in.
 const useWorker=new URL(location.href).searchParams.get('db')==='worker';
 if(useWorker){
   try{store=await openStoreAdapter(()=>new WorkerStore());n=await store.load();opened=true;dbMode='Web Worker'}catch(err){store?.close?.();store=null;console.warn('Worker startup failed; trying compatible SQLite mode.',err.message)}
 }
 if(!opened){store=await withDeadline(openStoreAdapter(openMainStore),25000,'SQLite open timed out');n=await withDeadline(store.load(),12000,'SQLite read timed out');dbMode='Compatibility mode (main thread)'}
 // Do not mistake a rejected/corrupt read for an empty database. Migration runs only after a successful null read.
 if(n){state=n}else{try{legacyRaw=localStorage.getItem(KEY)}catch{throw Error('Legacy storage cannot be checked; refusing to create an empty database')}if(legacyRaw!==null){const old=JSON.parse(legacyRaw);if(!validBackup(old))throw Error('Legacy data invalid');state=old;await store.save(state)}}
 state.plans.forEach(pruneVotes);
 try{const bytes=await store.raw();dbInfo={...dbInfo,bytes:bytes?.byteLength||0,integrity:bytes?'Loaded':'Empty'}}catch{}
}catch(e){blocked=true;startupError='Database unavailable: '+e.message+'. Saved data has not been intentionally erased. Try reloading in Safari or export the original from Data.';console.error(startupError)}
let pendingEdits=null;
async function save(next,{recover=false}={}){
 if(blocked&&!recover)return false;
 if(!validBackup(next))throw Error('These changes exceed the local record limit or contain invalid data.');
 try{
  if(!store)throw Error('SQLite unavailable');
  const saved=await store.save(next);
  // Publish edits only after the IndexedDB transaction commits.
  state=next;
  pendingEdits=null;
  blocked=false;
  startupError='';
  dbRows=[];
  dbInfo=saved||{...dbInfo,integrity:'Not checked'};
  return true;
 }catch(error){
  // Preserve attempted edits separately so a stale tab can still export its draft.
  if(!recover)pendingEdits=next;
  blocked=true;
  startupError='Could not save: '+error.message;
  alert(startupError);
  return false;
 }
}
const withPlan=plan=>({...state,plans:state.plans.some(p=>p.id===plan.id)
 ?state.plans.map(p=>p.id===plan.id?plan:p):[...state.plans,plan]});
const copyPlan=plan=>plan&&JSON.parse(JSON.stringify(plan));
// URLSearchParams safely encodes all imported text, including malformed UTF-16.
const mapsParameter=value=>new URLSearchParams({value}).toString().slice('value='.length);

const field=(name,label,value='',type='text',extra='')=>'<label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'>';
const select=(name,label,options,value)=>'<label for="'+name+'">'+label+'</label><select id="'+name+'" name="'+name+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>';
const textArea=(name,label,value='')=>'<label for="'+name+'">'+label+'</label><textarea id="'+name+'" name="'+name+'">'+esc(value)+'</textarea>';
const modes=[['fixed','Host selected venue'],['group','Choose together'],['byof','Bring your own food'],['potluck','Potluck'],['foodcourt','Food court'],['progressive','Progressive dinner']];
const policies=[['unknown','Not confirmed'],['yes','Allowed'],['no','Not allowed']];
const participation=[['venue','Eat at venue'],['bring','Bring own meal'],['delivery','Order delivery'],['share','Bring shared dish'],['before','Eat beforehand'],['social','Socialize only'],['later','Join later'],['decline','Cannot attend']];
const person=i=>state.friends.find(f=>f.id===i);
const title=(t,d)=>'<h1>'+esc(t)+'</h1><p class="muted">'+esc(d)+'</p>';
const button=(t,a,k='',cl='secondary')=>'<button type="button" class="'+cl+'" data-action="'+a+'" data-id="'+esc(k)+'">'+esc(t)+'</button>';
const go=h=>location.hash=h;
let discoveryResult='',dbRows=[],dbTable='friends',draft=null,sharePending=null,menuImage=null,ocrController=null;
const toolkit=createToolkit({state:()=>state,esc,field,select,textArea,title,button,participation,render,download,shareFile,localDate,
 async save(next){
  if(blocked)throw Error('Recover local storage before editing.');
  if(!await save(next))render();
  return !blocked;
 }
});
const toolsLink=(hash,label)=>'<a class="btn secondary" href="#'+esc(hash)+'">'+esc(label)+'</a>';
const money=c=>'$'+(c/100).toFixed(2);
const tableNames=['friends','circles','gatherings','circle_members','gathering_members','meal_plans','votes','availability'];
function home(){
 const tools=[['concierge','Food concierge'],['schedule','Schedule'],['simulate','Compatibility lab'],
  ['exchange','Share with friends'],['pickup','Pickup planner']];
 const next=state.plans.filter(plan=>upcoming(plan)).sort((a,b)=>eventTime(a)-eventTime(b)).slice(0,2);
 return '<section class="hero"><div class="hero-copy"><h1>Good food. Better company.</h1>'
  +'<p>Plan a shared table around everyone’s tastes.</p><div class="row"><a class="btn" href="#new">Create gathering</a>'
  +'<a class="btn secondary" href="#eatnow">Eat now</a></div></div>'
  +'<img src="./assets/shared-table.jpg" width="1050" height="700" alt=""></section>'
  +'<div class="dashboard"><section><h2>Upcoming gatherings</h2>'
  +(next.length?plansList(next):'<div class="card"><h3>No upcoming gatherings</h3><p class="muted">Create a gathering to coordinate meals and availability.</p><a href="#new">Plan a gathering</a></div>')
  +'<div class="tiles"><div class="tile"><b>'+state.friends.length+'</b><br>Food passports</div>'
  +'<div class="tile"><b>'+state.groups.length+'</b><br>Friend circles</div>'
  +'<div class="tile"><b>'+state.plans.length+'</b><br>Gatherings</div></div></section>'
  +'<section><h2>Planning tools</h2><div class="quick">'+tools.map(([route,label])=>
   '<a href="#'+route+'">'+label+'<span aria-hidden="true">→</span></a>').join('')+'</div></section></div>';
}

function friends(){return title('Food passports','Remember what makes each friend comfortable.')+'<a class="btn" href="#friend/new">＋ Add friend</a>'+state.friends.map(f=>'<section class="card"><div class="row between"><h2>'+esc(f.name)+'</h2><a href="#friend/'+f.id+'">Edit</a></div><div>'+list(f.likes).map(x=>'<span class="chip">'+esc(x)+'</span>').join('')+'</div><p>Budget: $'+esc(f.budget)+' · '+esc(f.diet||'No diet specified')+'</p>'+'<div class="dna">'+tasteDNA(f).map(x=>'<div><span>'+esc(x.label)+'</span><meter min="0" max="5" value="'+x.value+'"></meter></div>').join('')+'</div>'+(f.allergy?'<p class="warning">Allergy: '+esc(f.allergy)+' — verify with food provider.</p>':'')+'</section>').join('')+'<h2>Friend circles</h2><form data-form="group">'+field('name','Circle name','','text','required')+memberChecks([])+'<button>Create circle</button></form>'+state.groups.map(g=>'<section class="card"><div class="row between"><b>'+esc(g.name)+'</b>'+button('Share circle','share-circle',g.id)+button('Remove','delete-group',g.id,'danger')+'</div><p>'+g.members.map(x=>esc(person(x)?.name||'Removed')).join(', ')+'</p></section>').join('')}
function memberChecks(ids){return '<fieldset><legend>Friends</legend>'+state.friends.map(f=>'<label class="check"><input type="checkbox" name="members" value="'+f.id+'" '+(ids.includes(f.id)?'checked':'')+'>'+esc(f.name)+'</label>').join('')+'</fieldset>'}
function friendForm(i){if(i!=='new'&&!person(i))return title('Friend not found','Return to Friends.');const f=person(i)||{};return title(f.id?'Edit passport':'New passport','Only record information your friend agrees to share.')+'<form data-form="friend" data-id="'+esc(i)+'">'+field('name','Name',f.name,'text','required maxlength="80"')+field('likes','Favorite cuisines / foods (comma separated)',f.likes)+field('avoid','Dislikes / avoided foods',f.avoid)+field('diet','Dietary requirements',f.diet)+field('allergy','Allergies (never inferred)',f.allergy)+field('mood','Current food mood / cravings',f.mood)+['spicy','adventurous','healthy','sweet','savory'].map(k=>select(k,k+' preference (1–5)',[1,2,3,4,5].map(n=>[String(n),String(n)]),String(f[k]??3))).join('')+textArea('wishlist','Food bucket list (one per line)',f.wishlist)+select('hostVolunteer','Volunteer to host',[['','No'],['yes','Yes']],f.hostVolunteer)+field('budget','Meal budget ($)',f.budget??25,'number','min="0" max="10000" step="0.01" required')+'<button>Save passport</button></form>'+(f.id?'<section class="card"><h2>Learned food preferences</h2><p class="muted">Based on recorded meal ratings, not inferred dietary restrictions.</p>'+learnedDishes(f,state.plans).map(x=>'<p>'+esc(x.name)+' · '+x.average.toFixed(1)+'/5 ('+x.count+' ratings)</p>').join('')+button('Copy food passport','passport',f.id)+button('Show Food Passport QR','passport-qr',f.id)+'<div id="passport-qr" aria-live="polite"></div>'+button('Export passport file','share-friend',f.id)+button('Remove friend','delete-friend',f.id,'danger')+'</section>':'')}
function plansList(ps){return ps.length?ps.map(p=>'<article class="card"><span class="pill">'+esc(modes.find(x=>x[0]===p.mode)?.[1]||p.mode)+'</span><h2><a href="#plan/'+p.id+'">'+esc(p.name)+'</a></h2><p>'+esc(p.venue||'Location to decide')+' · '+esc(p.date)+' '+esc(p.time)+'</p><small>'+p.members.length+' invited</small></article>').join(''):'<p class="muted">No gatherings yet.</p>'}
function planForm(i){if(i&&!state.plans.some(p=>p.id===i))return title('Gathering not found','Return to Plans.');const p=state.plans.find(x=>x.id===i)||draft||{mode:'fixed',policy:'unknown',members:state.friends.map(f=>f.id)};const fixedSchedule=i?' readonly':'';return title('Plan a gathering','Pick the place yourself or decide together.')+'<form data-form="plan" data-id="'+esc(i||'')+'">'+field('name','Gathering name',p.name,'text','required')+select('mode','Gathering type',modes,p.mode)+(i?toolsLink('reschedule/'+p.id,'Preview a reschedule'):'')+field('venue','Venue / gathering address',p.venue,'text',fixedSchedule)+select('policy','Outside food / delivery policy',policies,p.policy)+field('date','Date',p.date,'date','required'+fixedSchedule)+field('time','Time',p.time||'18:00','time','required'+fixedSchedule)+field('offset','UTC offset for event (optional, e.g. -08:00)',p.offset,'text',fixedSchedule)+field('duration','Duration in minutes',p.duration??60,'number','min="15" max="1440" step="1" required')+field('cuisine','Cuisine / food theme',p.cuisine)+textArea('stops','Progressive dinner stops or food court vendors (one per line)',p.stops)+select('circle','Use a circle',[['','Select friends manually'],...state.groups.map(g=>[g.id,g.name])],'')+memberChecks(p.members)+'<div class="menu-review"><div>'+textArea('menu','Menu: one per line, Dish | cuisine/ingredients/taste tags | price',p.menu)
 +button('Format pasted menu prices','format-menu')+'</div><div><label>Read a menu photo (English)<input type="file" id="menu-photo" accept="image/*"></label>'
 +'<img id="menu-review-photo" alt="Original menu photo for review" hidden><p id="ocr-status" role="status"></p></div></div>'+'<p class="muted">Read a menu photo or paste text. Review each dish and add verified ingredient details.</p>'+textArea('choices','Restaurant or cuisine voting choices (one per line)',p.choices)+textArea('slots','Alternative times (YYYY-MM-DD HH:MM, one per line)',p.slots)+'<button>Save gathering</button></form>'}
// Deduplicate poll choices and use a locale-independent local date.
const lines=uniqueLines;
function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function ranked(f,p){return personalizedIdeas(f,p.menu,state.plans,p.id).map(x=>({d:x.name+(x.price===null?' · price unknown':' · $'+x.price)+(x.history?' · previous rating '+x.history.average.toFixed(1)+'/5':'')}))}
function choicePoll(p,key,label,opts){if(!opts.length||!p.members.length)return '';return '<h2>'+label+'</h2>'+opts.map(o=>'<div class="tile"><b>'+esc(o)+'</b> · '+p.members.filter(m=>(p[key]||{})[m]===o).length+' votes</div>').join('')+'<form data-form="poll" data-id="'+p.id+'" data-key="'+key+'">'+select('member','Friend',p.members.map(m=>[m,person(m)?.name||'Friend']),'')+select('choice','Choice',[['','No vote'],...opts.map(o=>[o,o])],'')+'<button>Save response</button></form>'}
function pickupTimelines(p){
 if(p.policy!=='yes')return '';
 return p.members.flatMap(id=>{
  const meal=p.responses[id];
  if(!meal||!['bring','delivery'].includes(meal.mode)||!meal.travel||!meal.prep)return [];
  const times=pickupPlan(meal.pickupDate||p.date,meal.arrival||p.time,Number(meal.travel),Number(meal.prep));
  if(!times)return [];
  const handoff=meal.mode==='delivery'?'dispatch by ':'pick up by ';
  return '<p>'+esc(person(id)?.name)+' · order by '+esc(times.orderBy)+' · '+handoff+esc(times.pickupBy)
   +' · arrive '+esc(times.arrival)+'</p>';
 }).join('');
}
function insights(p){const c=coordination(p),rank=fairRanking(p.members.map(person).filter(Boolean),p.choices,state.plans.filter(q=>q.id!==p.id));return '<section class="card"><h2>Gathering intelligence</h2><p>'+c.planned+' planned · '+c.unplanned+' unresolved · '+c.declined+' declined</p>'+(c.duplicates.length?'<p class="warning">Duplicate shared dishes: '+esc(c.duplicates.join(', '))+'</p>':'')+(rank.length?'<h3>Preference ranking (not dietary safety)</h3>'+rank.map(x=>'<p>'+esc(x.choice)+' · '+x.matches+'/'+x.total+' preference matches · '+x.weighted+'% fairness-weighted score</p>').join(''):'')+'<h3>Pickup / arrival timeline</h3>'+(c.timeline.length?c.timeline.map(x=>'<p>'+esc(x.arrival)+' · '+esc(person(x.id)?.name)+' · '+esc(x.food||x.mode)+'</p>').join(''):'<p class="muted">No times entered.</p>')+pickupTimelines(p)+'</section>'}
function advancedPlan(p){const costs=splitExpenses(p),overlap=conflicts(p,state.plans),slots=scheduleOptions(p);return '<section class="card"><h2>Schedule & coordination</h2>'+(overlap.length?'<p class="warning">Possible shared-attendee overlap: '+esc(overlap.map(x=>x.name).join(', '))+'</p>':'<p>No detected conflicts in local plans.</p>')+(p.stops?'<h3>Stops / vendors</h3>'+lines(p.stops).map(x=>'<p>'+esc(x)+'</p>').join(''):'')+(slots.length?'<h3>Availability (multiple slots per friend)</h3>'+slots.map(x=>'<p>'+esc(x.slot)+' · '+x.count+'/'+p.members.length+(datedSlot(x.slot)?button('Use '+x.slot,'adopt-slot',p.id+'|'+x.slot):'')+'</p>').join('')+p.members.map(id=>'<form data-form="multi" data-id="'+p.id+'" data-member="'+id+'"><b>'+esc(person(id)?.name)+'</b>'+lines(p.slots).map(x=>'<label class="check"><input type="checkbox" name="slots" value="'+esc(x)+'" '+((p.multiAvailability?.[id]||[p.availability?.[id]]).includes(x)?'checked':'')+'>'+esc(x)+'</label>').join('')+'<button>Save availability</button></form>').join(''):'')+'<h3>Optional equal expense split</h3><p>Total entered: '+money(costs.total)+'</p>'+costs.entries.map(x=>'<p>'+esc(person(x.id)?.name)+' · paid '+money(x.cents)+' · equal share '+money(x.share)+' · net '+money(x.cents-x.share)+'</p>').join('')+'<p class="muted">Only people with recorded costs are included. No payments are processed.</p></section>'}
function plan(i){const p=state.plans.find(x=>x.id===i);if(!p)return title('Gathering not found','Return to Plans.');let ready=0;const cards=p.members.map(m=>{const f=person(m);if(!f)return '';const r=p.responses?.[m]||{};const allowed=participation.filter(([k])=>allowedMode(k,p.policy));const valid=allowed.some(([k])=>k===r.mode);if(valid&&r.mode&&r.mode!=='decline')ready++;const suggestions=ranked(f,p),rescue=foodRescue(f,p),history=fairness(f,state.plans);return '<article class="card"><h2>'+esc(f.name)+'</h2><small>'+esc(f.diet||'No diet specified')+' · $'+esc(f.budget)+'</small>'+(f.allergy||f.diet?'<p class="warning">Diet/allergy suitability is unverified. Confirm ingredients and cross-contact with provider.</p>':'')+'<p><b>Unverified menu ideas:</b> '+(suggestions.length?suggestions.map(x=>esc(x.d)).join(' · '):'No matching menu data supplied.')+'</p>' +(!valid&&r.mode?'<p class="warning">Previous meal choice conflicts with venue policy. Choose again.</p>':'')+(p.policy==='yes'&&p.venue.trim()?'<a href="https://www.google.com/maps/search/?api=1&query='+mapsParameter((list(f.likes)[0]||'takeout')+' near '+p.venue)+'" target="_blank" rel="noopener noreferrer">Find nearby takeout ↗</a> · <a href="https://www.google.com/maps/dir/?api=1&destination='+mapsParameter(p.venue)+'" target="_blank" rel="noopener noreferrer">Directions ↗</a>':'<p class="muted">Nearby takeout requires a venue and confirmed outside-food permission.</p>')+'<p><a href="#pickup">Calculate pickup / order deadlines</a></p><p class="muted">'+esc(rescue.hasMatch?'Potential preference match; verify details.':rescue.alternatives.join(' · '))+'</p><form data-form="meal" data-id="'+p.id+'" data-member="'+m+'">'+select('mode','Participation',[['','Not decided'],...allowed],valid?r.mode:'')+field('food','Personal meal or contribution',r.food)+field('arrival','Arrival time',r.arrival,'time')
 +(p.policy==='yes'?field('pickupDate','Pickup arrival date (if different)',r.pickupDate,'date')
  +field('travel','Pickup travel minutes',r.travel,'number','min="0" max="720"')
  +field('prep','Order preparation minutes',r.prep,'number','min="0" max="720"'):'')+field('picker','Pickup contact or assignee',r.picker)+field('servings','Servings for shared dishes',r.servings,'number','min="1" max="999"')+field('notes','Coordination notes',r.notes)+field('cost','Amount paid ($, optional)',r.cost,'number','min="0" max="10000" step="0.01"')+'<button>Save meal plan</button></form><form data-form="feedback" data-id="'+p.id+'" data-member="'+m+'"><h3>Meal feedback</h3><small>'+ (history.average===null?'No prior ratings':history.average.toFixed(1)+'/5 average from '+history.count+' ratings')+'</small>'+select('rating','Satisfaction',[1,2,3,4,5].map(n=>[String(n),String(n)]),String(p.feedback?.[m]?.rating??5))+field('note','Memory / notes',p.feedback?.[m]?.note)+'<button>Save feedback</button></form></article>'}).join('');return toolsLink('toolkit/'+p.id,'Gathering toolkit')+title(p.name,(p.venue||'Location to decide')+' · '+p.date+' '+p.time)+'<div class="row"><a class="btn secondary" href="#edit/'+p.id+'">Edit gathering</a>'+button('Calendar file','calendar',p.id)+button('Copy summary','share',p.id)+button('Share gathering file','share-gathering',p.id)+button('Repeat gathering','repeat',p.id)+button('Delete','delete-plan',p.id,'danger')+'</div><section class="card"><h2>Participation plans</h2><b>'+ready+' / '+p.members.length+' planned</b><div class="meter"><i style="width:'+(p.members.length?100*ready/p.members.length:0)+'%"></i></div><p class="muted">Self-reported plans, not confirmed attendance or food safety.</p></section>'+choicePoll(p,'votes','Food vote',lines(p.choices))+insights(p)+advancedPlan(p)+'<h2>Individual meal coordination</h2>'+cards}
function restaurantSearch(){
 return '<section class="card"><h2>Find restaurants</h2><form data-form="restaurants">'
  +field('query','Restaurant name or cuisine')+field('area','City or neighborhood (optional)')
  +'<button>Search</button></form><div id="restaurant-results" aria-live="polite"></div></section>';
}
function discovery(){const d=discoveries(state),rank=fairRanking(state.friends,cuisines.join('\n'),state.plans);return title('Discover','Try a new cuisine, or revisit a favorite.')+toolsLink('compare','Compare saved menus')+restaurantSearch()+'<section class="card"><h2>Food roulette</h2>'+button('Spin preference matches','roulette')+'<p role="status">'+esc(discoveryResult)+'</p><h3>Preference ranking</h3>'+rank.filter(x=>x.matches).slice(0,6).map(x=>'<p>'+esc(x.choice)+' · '+x.weighted+'%</p>').join('')+'</section><section class="card"><h2>Food challenges</h2><p>'+d.reviewed+' reviewed gatherings · '+d.cuisines.length+' cuisines recorded</p><p>Explore next: '+esc(d.challenge.slice(0,4).join(', '))+'</p><h3>Bucket list</h3>'+d.wish.map(x=>'<p>'+esc(x)+'</p>').join('')+'</section><section class="card"><h2>Food memories</h2>'+state.plans.filter(p=>Object.keys(p.feedback||{}).length).map(p=>'<h3>'+esc(p.name)+'</h3>'+Object.entries(p.feedback).map(([id,r])=>'<p>'+esc(person(id)?.name)+' · '+r.rating+'/5 · '+esc(r.note)+'</p>').join('')).join('')+'</section>'}
function schedule(){return title('Schedule','Upcoming and past plans; possible shared-attendee conflicts.')+'<a class="btn" href="#eatnow">Eat now</a>'+state.plans.slice().sort((a,b)=>eventTime(a)-eventTime(b)).map(p=>'<section class="card"><a href="#plan/'+p.id+'"><b>'+esc(p.name)+'</b></a><p>'+esc(p.date)+' '+esc(p.time)+' '+esc(p.offset||'local time')+'</p>'+ (conflicts(p,state.plans).length?'<p class="warning">Possible overlap</p>':'')+'</section>').join('')}
function simulator(){return title('Compatibility lab','Test a hypothetical gathering without changing your saved plans.')+'<form data-form="simulate">'+field('venue','Hypothetical venue')+select('policy','Outside food policy',policies,'unknown')+textArea('menu','Menu: Dish | ingredients or tags | price')+memberChecks(state.friends.map(f=>f.id))+'<button>Run simulation</button></form><div id="simulation" aria-live="polite"></div>'}
function conciergePage(){return title('Food concierge','Local rule-based assistant — no AI model or network service.')+'<form data-form="concierge">'+textArea('request','What would you like to plan?')+field('venue','Host venue (optional)')+select('policy','Outside food',policies,'unknown')+textArea('menu','Menu (optional)')+memberChecks(state.friends.map(f=>f.id))+'<button>Suggest a plan</button></form><div id="answer" aria-live="polite"></div>'}
function exchangePage(){return title('Share with friends','Exchange selected copies between phones without an account.')+toolsLink('reply','Guest reply cards')+'<section class="card"><p>Export a friend passport from Friends, a circle from Friends, or a gathering from Plans. Share the downloaded file using your phone’s Files, AirDrop or messaging app. Recipients import it here.</p><p>Names and favorite foods are included. Diet and allergy details are optional. Budgets are not shared: imported profiles start with an editable $25 placeholder. Meal responses, expenses, notes and ratings are excluded. Venue permissions must be reconfirmed.</p><label for="share-import">Choose a FoodCircle share file</label><input id="share-import" type="file" accept=".json,application/json"><div id="share-preview" aria-live="polite"></div></section>'}
function pickupPage(){return title('Pickup planner','Calculate order and pickup deadlines from your own time estimates.')+'<form data-form="pickup">'+field('date','Gathering date',localDate(),'date','required')+field('arrival','Arrival time','18:00','time','required')+field('travel','Travel from pickup to gathering (minutes)',15,'number','required min="0" max="720" step="1"')+field('prep','Food preparation / wait time (minutes)',20,'number','required min="0" max="720" step="1"')+'<button>Calculate timeline</button></form><div id="pickup-result" aria-live="polite"></div><section class="card"><h2>Find food near a venue</h2><form data-form="find-food">'+field('venue','Gathering location','','text','required')+field('cuisine','Preferred food or cuisine','','text','required')+'<button>Find nearby food</button></form><p class="muted">Opens a map search. FoodCircle does not obtain live menus, travel times or venue permissions.</p></section>'}
function settings(){return title('Your data','This version runs locally in your browser.')+toolsLink('merge','Merge a backup')+toolsLink('backup-health','Check a backup')+toolsLink('benchmark','Save speed benchmark')+'<section class="card"><p><a href="#exchange">Share selected profiles, circles or gatherings</a></p><p>Export a backup or share a sanitized summary. Exports contain personal food information; share only with consent. No cloud sync or accounts.</p>'+ '<p><b>SQLite · IndexedDB</b> · '+esc(dbMode)+' · release 0.3.12 · '+dbInfo.tables+' tables · '+dbInfo.bytes+' bytes · Integrity: '+esc(dbInfo.integrity)+'</p>'+button('Export SQLite','sqlite-export')+button('Export JSON','export')+(pendingEdits?button('Export unsaved edits','export-pending'):'')+button('Integrity check','integrity')+'<label for="sqlite-import">Restore SQLite backup</label><input id="sqlite-import" type="file" accept=".sqlite,.db">'+(blocked?button('Export original','raw')+button('Replace saved data (advanced)','reset','','danger'):'')+(!blocked&&!state.friends.length&&!state.plans.length&&!state.groups.length?button('Load sample friends','demo'):'')+'<label for="import">Import backup (replaces local data)</label><input id="import" type="file" accept=".json,application/json"><p>'+button('Clear local data','clear','','danger')+'</p></section><section class="card"><h2>Database browser</h2><p class="muted">Read-only table viewer, up to 100 rows. Records may contain private information.</p><form data-form="browse">'+select('table','Table',tableNames.map(t=>[t,t]),dbTable)+'<button>Read table</button></form><pre class="data-preview">'+esc(JSON.stringify(dbRows,null,2))+'</pre></section>'}
function render(){sharePending=null;ocrController?.abort();if(menuImage){URL.revokeObjectURL(menuImage);menuImage=null}let [page,i]=location.hash.slice(1).split('/');page=page||'home';toolkit.clear(page);if(page==='eatnow'&&draft?.name!=='Eat now'){const d=new Date();draft={mode:'group',policy:'unknown',name:'Eat now',date:localDate(d),time:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),members:state.friends.map(f=>f.id)}}// Keep the parent destination highlighted while its detail pages are open.
 const parent={friend:'friends',plan:'plans',new:'plans',edit:'plans',eatnow:'plans',reschedule:'plans',ingredients:'plans',toolkit:'plans',merge:'settings','backup-health':'settings',benchmark:'settings'}[page]||page;
 document.querySelectorAll('.site-nav a').forEach(a=>{if(a.hash==='#'+parent)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});app.innerHTML=page==='friends'?friends():page==='friend'?friendForm(i):page==='plans'?title('Gatherings','Your upcoming and past meals.')+'<a class="btn" href="#new">＋ New gathering</a>'+plansList(state.plans):page==='new'||page==='edit'?planForm(i):page==='plan'?plan(i):page==='toolkit'?toolkit.gathering(i):page==='reply'?toolkit.replyPage():page==='merge'?toolkit.backupPage():page==='compare'?toolkit.comparePage(i):page==='reschedule'?toolkit.reschedulePage(i):page==='ingredients'?toolkit.ingredientsPage(i):page==='backup-health'?toolkit.healthPage():page==='benchmark'?toolkit.benchmarkPage():page==='settings'?settings():(page==='exchange'||page==='passport')?exchangePage():page==='pickup'?pickupPage():page==='discover'?discovery():page==='schedule'?schedule():page==='concierge'?conciergePage():page==='simulate'?simulator():page==='eatnow'?planForm():home();if(page==='passport'){
 try{previewShare(passportFromCode(i||''),$('#share-preview'))}
 catch(error){$('#share-preview').textContent='Cannot open passport: '+error.message}
 }
 if(startupError||blocked)app.insertAdjacentHTML('afterbegin','<section class="card warning" role="alert"><b>Storage needs attention</b><p>'+esc(startupError||'Reload before editing. Unsaved edits can be exported from Data.')+'</p><a href="./launch-042.html?db=main#settings">Retry SQLite</a> · <a href="./recovery.html?v=042">Recover saved data</a></section>');/* Namespace repeated named fields and keep stable feature hooks such as the OCR input. */app.querySelectorAll('form').forEach((f,i)=>f.querySelectorAll('[id][name]').forEach(el=>{const old=el.id;el.id='f'+i+'-'+old;f.querySelectorAll('label').forEach(l=>{if(l.htmlFor===old)l.htmlFor=el.id})}))}
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
async function shareFile(name,text,type='application/json'){
 // Embedded browsers can expose Web Share while rejecting construction or capability checks.
 try{
  if(navigator.share&&navigator.canShare&&typeof File==='function'){
   const options={files:[new File([text],name,{type})]};
   if(navigator.canShare(options)){await navigator.share(options);return}
  }
 }catch(error){if(error.name==='AbortError')return}
 download(name,text,type);
}
app.addEventListener('submit',async e=>{e.preventDefault();if(busy||$('#menu-photo')?.disabled)return;const form=e.target;if(form.dataset.toolkit){
 busy=true;try{await toolkit.submit(form)}catch(error){alert(error.message)}finally{busy=false}return;
 }if(blocked&&!['simulate','concierge','browse','pickup','find-food','restaurants'].includes(form.dataset.form))return alert('Storage is unavailable. Recover or reload before editing.');busy=true;try{const d=new FormData(form),v=Object.fromEntries(d),k=form.dataset.id,p=copyPlan(state.plans.find(x=>x.id===k));
 let next,route;const initialRoute=location.hash;
 switch(form.dataset.form){
 case 'restaurants':{
  const results=restaurantHistory(state.plans,v.query);
  const query=[v.query.trim()||'restaurants',v.area.trim()].filter(Boolean).join(' near ');
  $('#restaurant-results').innerHTML='<h3>From your gatherings</h3>'
   +(results.length?results.slice(0,20).map(x=>'<p><b>'+esc(x.venue)+'</b> · '+esc(x.cuisine||'Cuisine unspecified')
     +' · '+x.visits+' gatherings'+(x.average===null?'':' · '+x.average.toFixed(1)+'/5')+'</p>').join(''):'<p>No matches in your gatherings.</p>')
   +'<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query='
   +mapsParameter(query)+'">Search maps for '+esc(query)+'</a>';
  return;
 }
 case 'pickup':{const result=pickupPlan(v.date,v.arrival,Number(v.travel),Number(v.prep));if(!result)return alert('Enter valid dates and whole-minute estimates.');$('#pickup-result').innerHTML='<section class="card"><h2>Suggested timeline</h2><p>Order by: '+esc(result.orderBy)+'</p><p>Pickup by: '+esc(result.pickupBy)+'</p><p>Arrive: '+esc(result.arrival)+'</p><small>Venue-local times; confirm preparation and travel with the provider.</small></section>';return}case 'find-food':{if(!v.venue.trim()||!v.cuisine.trim())return;window.open('https://www.google.com/maps/search/?api=1&query='+mapsParameter(v.cuisine+' near '+v.venue),'_blank','noopener,noreferrer');return}case 'simulate':{const members=d.getAll('members').map(person).filter(Boolean);if(!members.length)return alert('Select friends.');const rows=members.map(f=>({name:f.name,...foodRescue(f,v)}));const count=rows.filter(x=>x.hasMatch).length;$('#simulation').innerHTML='<section class="card"><h2>'+esc(v.venue||'Hypothetical gathering')+'</h2><p>'+count+'/'+rows.length+' have positive text-based preference matches. This is not a safety score or attendance prediction.</p>'+rows.map(x=>'<p><b>'+esc(x.name)+'</b> · '+esc(x.hasMatch?x.ideas.map(y=>y.name).join(', '):x.alternatives.join(' / '))+'</p>').join('')+'</section>';return}case 'browse':try{dbTable=v.table;dbRows=await store.browse(v.table);render()}catch(e){alert(e.message)}return;case 'concierge':{const members=d.getAll('members').filter(person);if(!members.length)return alert('Select friends.');const result=concierge({request:v.request,friends:members.map(person),venue:v.venue,policy:v.policy,menu:v.menu,plans:state.plans});draft={name:v.request.trim().slice(0,80)||'Food gathering',mode:result.mode,venue:v.venue,policy:v.policy,menu:v.menu,choices:result.options.map(x=>x.choice).join('\n'),members};$('#answer').innerHTML='<section class="card"><h2>Suggested plan</h2><p>'+esc(result.note)+'</p>'+result.people.map(x=>'<p><b>'+esc(x.name)+'</b> · '+esc(x.hasMatch?x.ideas.map(y=>y.name).join(', '):x.alternatives.join(' / '))+'</p>').join('')+'<a class="btn" href="#new">Review and schedule</a><p class="muted">'+esc(result.people[0]?.warning)+'</p></section>';return}case 'multi':if(p&&p.members.includes(form.dataset.member)){p.multiAvailability??={};p.multiAvailability[form.dataset.member]=[...new Set(d.getAll('slots'))].filter(x=>lines(p.slots).includes(x));next=withPlan(p)}break;case 'feedback':if(p&&p.members.includes(form.dataset.member)){const rating=Number(v.rating);if(!Number.isInteger(rating)||rating<1||rating>5)return;p.feedback??={};p.feedback[form.dataset.member]={rating,note:v.note};next=withPlan(p)}break;case 'friend':{if(!v.name.trim()||!Number.isFinite(Number(v.budget))||Number(v.budget)<0||Number(v.budget)>10000)return alert('Enter a name and valid budget.');v.name=v.name.trim();const f={...person(k),...v,id:person(k)?k:id(),budget:Number(v.budget)};next={...state,friends:person(k)?state.friends.map(old=>old.id===f.id?f:old):[...state.friends,f]};route='friends';break}case 'group':{const members=[...new Set(d.getAll('members'))].filter(person);if(!members.length||!v.name.trim())return alert('Enter a circle name and choose at least one friend.');next={...state,groups:[...state.groups,{id:id(),name:v.name.trim(),members}]};break}case 'plan':{const members=[...new Set(d.getAll('members'))].filter(person);if(!members.length||!v.name.trim()||!validDate(v.date)||!validTime(v.time))return alert('Enter a name, valid date/time and at least one friend.');if(v.offset&&!validOffset(v.offset))return alert('Use an explicit UTC offset like -08:00.');if(!Number.isInteger(Number(v.duration))||Number(v.duration)<15||Number(v.duration)>1440)return alert('Invalid duration');if(v.mode!=='group'&&!v.venue.trim())return alert('Enter the gathering location.');if(!modes.some(([x])=>x===v.mode)||!policies.some(([x])=>x===v.policy))return alert('Invalid gathering settings.');v.name=v.name.trim();if(p&&['date','time','offset','venue'].some(key=>(p[key]||'')!==(v[key]||'')))return alert('Use the reschedule preview to update the time or venue.');const edited={...p,...v,id:p?.id||id(),members,responses:p?.responses||{},votes:p?.votes||{},availability:p?.availability||{}};delete edited.circle;
 if(p?.venue.trim().toLowerCase()!==v.venue.trim().toLowerCase())delete edited.venueDetails;
 if(edited.hostId&&!members.includes(edited.hostId))edited.hostId='';
 if(edited.itinerary)edited.itinerary=edited.itinerary.map(stop=>({...stop,attendees:stop.attendees.filter(id=>members.includes(id))}));
 for(const key of ['responses','votes','availability','feedback','multiAvailability'])for(const m of Object.keys(edited[key]||{}))if(!members.includes(m))delete edited[key][m];// Remove votes for options deleted by the host.
for(const [key,source] of [['votes','choices'],['availability','slots']])for(const m of Object.keys(edited[key]))if(!lines(edited[source]).includes(edited[key][m]))delete edited[key][m];for(const k of Object.keys(edited.multiAvailability||{}))edited.multiAvailability[k]=edited.multiAvailability[k].filter(x=>lines(edited.slots).includes(x));next=withPlan(edited);route='plan/'+edited.id;break}case 'meal':if(p&&p.members.includes(form.dataset.member)){if(v.mode&&!allowedMode(v.mode,p.policy))return alert('Venue does not permit this meal option.');if(v.arrival&&!validTime(v.arrival))return alert('Invalid arrival time.');if(v.cost!==''&&(!/^\d+(?:\.\d{1,2})?$/.test(v.cost)||Number(v.cost)>10000))return alert('Invalid expense');if(v.pickupDate&&!validDate(v.pickupDate))return alert('Invalid pickup date.');if(!['travel','prep'].every(k=>!v[k]||/^\d{1,3}$/.test(v[k])&&Number(v[k])<=720))return alert('Use whole minutes from 0 to 720.');if(v.servings&&!/^(?:[1-9]\d{0,2})$/.test(v.servings))return alert('Enter 1 to 999 servings.');p.responses??={};p.responses[form.dataset.member]={...p.responses[form.dataset.member],...v};next=withPlan(p)}break;case 'poll':if(p&&p.members.includes(v.member)&&['votes','availability'].includes(form.dataset.key)){const key=form.dataset.key;if(v.choice&&!lines(p[key==='votes'?'choices':'slots']).includes(v.choice))return alert('Invalid poll choice.');if(v.choice)p[key][v.member]=v.choice;else delete p[key][v.member];if(key==='availability'&&p.multiAvailability)delete p.multiAvailability[v.member];next=withPlan(p)}break;
 }
 if(!next)return;
 if(await save(next)){
  if(form.dataset.form==='plan')draft=null;
  if(route&&location.hash===initialRoute)go(route);
  render();
 }else render();
 }catch(error){alert(error.message)}finally{busy=false}});
function previewShare(pkg,preview){
 const info=inspectPackage(pkg);
 sharePending=pkg;
 const name=pkg.payload.friends[0]?.name;
 preview.innerHTML='<p>'+esc(info.kind==='friend'?name:info.kind)+' · '+info.friends+' friends · '+info.groups+' circles · '+info.plans+' gatherings</p>'
  +'<p>Includes restrictions: '+(info.restrictions?'yes':'no')+'. Confirm permission before storing these profiles.</p>'
  +button('Import as new copies','accept-share');
}
async function readMenuPhoto(input){
 const file=input.files?.[0];
 if(!file)return;
 const menu=input.form.elements.menu;
 const status=$('#ocr-status');
 input.disabled=true;
 status.textContent='Reading the image locally…';
 const preview=$('#menu-review-photo');
 if(menuImage)URL.revokeObjectURL(menuImage);
 if(file.type.startsWith('image/')&&file.size<=12*1024*1024){
  menuImage=URL.createObjectURL(file);
  preview.src=menuImage;
  preview.hidden=false;
 }else{
  preview.hidden=true;
  preview.removeAttribute('src');
  menuImage=null;
 }
 // Stop recognition when leaving the editor instead of retaining a worker until timeout.
 const controller=new AbortController();
 ocrController=controller;
 try{
  const text=await withDeadline(recognizeMenu(file,n=>{status.textContent='Reading image · '+n+'%'},controller.signal),90000,'Image recognition timed out');
  if(!status.isConnected)return;
  if(!text)throw Error('No text found. Try a closer, well-lit photo.');
  // Keep manual edits made while OCR was running.
  menu.value=[menu.value.trim(),normalizeMenuText(text).text].filter(Boolean).join('\n');
  status.textContent='Review every line before saving, especially prices and ingredients.';
 }catch(error){status.textContent=error.message}
 finally{controller.abort();if(ocrController===controller)ocrController=null;input.disabled=false;input.value=''}
}
app.addEventListener('input',event=>{
 if(event.target.form?.dataset.toolkit==='reschedule')toolkit.invalidateReschedule();
});
app.addEventListener('change',async e=>{if(e.target.id.startsWith('tool-')&&e.target.type==='file'){
 try{await toolkit.read(e.target)}catch(error){alert(error.message)}return;
 }if(e.target.id==='menu-photo'){await readMenuPhoto(e.target);return}if(e.target.id==='share-import'){sharePending=null;const preview=$('#share-preview');if(!preview)return;preview.textContent='';const file=e.target.files?.[0];if(!file)return;try{if(file.size>1024*1024)throw Error('Share file exceeds 1 MB');const pkg=JSON.parse(await file.text());if(!preview.isConnected||e.target.files?.[0]!==file)return;previewShare(pkg,preview);}catch(err){if(preview.isConnected&&e.target.files?.[0]===file)preview.textContent='Cannot import: '+err.message}return;}if(e.target.name==='circle'){const g=state.groups.find(g=>g.id===e.target.value);if(g)app.querySelectorAll('[name=members]').forEach(c=>c.checked=g.members.includes(c.value))}if((e.target.id==='import'||e.target.id==='sqlite-import')&&e.target.files[0]){if(busy)return;busy=true;try{const file=e.target.files[0];const {value:n}=await inspectBackupFile(file,inspectSQLiteBackup);if(e.target.isConnected&&e.target.files?.[0]===file&&confirm('Replace local data?')){n.plans.forEach(pruneVotes);await save(n,{recover:true});render()}}catch(error){alert('Cannot restore backup: '+error.message)}finally{busy=false;e.target.value=''}}});

app.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||busy)return;if(b.dataset.action.startsWith('tool-')){
 busy=true;try{await toolkit.click(b.dataset.action,b.dataset.id)}catch(error){alert(error.message)}finally{busy=false}return;
 }if(blocked&&['delete-friend','delete-group','delete-plan','repeat','demo','clear'].includes(b.dataset.action))return alert('Storage is unavailable. Recover or reload before editing.');busy=true;try{const k=b.dataset.id,p=state.plans.find(x=>x.id===k);let next,route;const initialRoute=location.hash;switch(b.dataset.action){
 case 'passport-qr':{
  const friend=person(k);
  if(!friend||!confirm('Show a scannable copy of this profile with permission?'))return;
  const restrictions=confirm('Include this person’s diet, allergies and avoided foods? Choose Cancel to share favorites only.');
  const link=new URL('./',location.href);
  const output=$('#passport-qr');
  try{link.hash='passport/'+passportCode(friend,restrictions)}catch(error){output.textContent=error.message;return}
  const canvas=document.createElement('canvas');
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Food Passport QR code');
  try{await drawPassportQR(canvas,link.href)}catch(error){output.textContent=error.message;return}
  const anchor=document.createElement('a');
  anchor.href=link.href;
  anchor.textContent='Open or copy passport link';
  output.replaceChildren(canvas,anchor);
  return;
 }
 case 'adopt-slot':{
  const [planId,slot]=k.split('|');
  const gathering=state.plans.find(x=>x.id===planId);
  if(blocked||!gathering||!lines(gathering.slots).includes(slot))return;
  const scheduled=datedSlot(slot);
  if(!scheduled)return;
  toolkit.prepareReschedule(planId,{...gathering,...scheduled});
  go('reschedule/'+planId);
  return;
 }
 case 'share-friend':case 'share-circle':case 'share-gathering':{const kind=b.dataset.action.slice(6);if(!confirm('Share only with permission from the people included. The file includes names and favorites, and for gatherings the venue, menu and schedule. Continue?'))return;const restrictions=confirm('Include private dietary restrictions and allergies? Cancel excludes them.');const pkg=makePackage(state,kind,k,restrictions);await shareFile('foodcircle-'+kind+'.json',JSON.stringify(pkg,null,2));return}case 'accept-share':{if(blocked||!sharePending)return alert('Recover storage or select a share file first.');if(!confirm('Create new copies without overwriting existing data?'))return;if(await save(mergePackage(state,sharePending))){sharePending=null;if(location.hash===initialRoute)go('friends');alert('Imported as new copies. Review imported budgets and restrictions.')}render();return}case 'format-menu':{const area=b.closest('form')?.querySelector('[name=menu]');if(!area)return;const result=normalizeMenuText(area.value);area.value=result.text;alert(result.converted+' menu lines formatted. Review prices and add ingredient tags before saving.');return}case 'passport':{const f=person(k);if(!f)return;const include=confirm('Include private dietary restrictions and allergies? Cancel shares favorites only.');const summary=passportSummary(f,include);if(!confirm('Share this profile only with your friend’s permission. Copy to clipboard?'))return;try{await navigator.clipboard.writeText(summary);alert('Passport copied.')}catch{prompt('Copy passport',summary)}return}case 'roulette':{const chosen=roulette(fairRanking(state.friends,cuisines.join('\n'),state.plans));discoveryResult=chosen?'Try '+chosen.choice:'Add food preferences first.';render();return}case 'delete-friend':{
 if(!confirm('Remove friend from all circles and gatherings?'))return;
 const detach=members=>members.filter(id=>id!==k);
 const plans=state.plans.map(plan=>{
  if(!plan.members.includes(k))return plan;
  const edited=copyPlan(plan);
  edited.members=detach(edited.members);
  if(edited.hostId===k)edited.hostId='';
  for(const stop of edited.itinerary||[])stop.attendees=detach(stop.attendees);
  for(const key of ['responses','votes','availability','feedback','multiAvailability'])if(edited[key])delete edited[key][k];
  return edited;
 });
 // Circle backups can contain future fields. Only interpret itinerary data on gatherings.
 next={...state,friends:state.friends.filter(f=>f.id!==k),groups:state.groups.map(g=>({...g,members:detach(g.members)})),plans};
 route='friends';
 break;
 }
 case 'delete-group':if(!confirm('Remove circle?'))return;next={...state,groups:state.groups.filter(x=>x.id!==k)};break;
 case 'delete-plan':if(!confirm('Delete gathering?'))return;next={...state,plans:state.plans.filter(x=>x.id!==k)};route='plans';break;
 case 'raw':try{const bytes=await store?.raw();if(bytes)download('foodcircle-original.sqlite',bytes,'application/octet-stream');else download('foodcircle-original.json',legacyRaw??localStorage.getItem(KEY)??'','application/json')}catch{alert('Storage inaccessible.')}return;case 'sqlite-export':try{const bytes=await store?.raw();if(!bytes)throw Error('No saved database');download('foodcircle.sqlite',bytes,'application/octet-stream')}catch(e){alert(e.message)}return;case 'integrity':try{dbInfo=await store.diagnostics();alert('Integrity: '+dbInfo.integrity);render()}catch(e){alert(e.message)}return;case 'repeat':if(!p)return;const date=prompt('New date (YYYY-MM-DD)',p.date);if(!validDate(date))return;/* Confirm offset again for a different date to avoid carrying DST assumptions. */const copy=repeatGathering(p,date);next=withPlan(copy);route='plan/'+copy.id;break;case 'reset':if(prompt('This replaces the saved database, possibly destroying existing records. Export the original first. Type REPLACE to continue.')!=='REPLACE')return;await save(state,{recover:true});render();return;case 'demo':if(state.friends.length||state.plans.length||state.groups.length)return;next=demo();{const members=next.friends.map(f=>f.id);next.groups.push({id:id(),name:'Sample circle',members});next.plans.push({id:id(),name:'Sample food court',venue:'Sample venue',mode:'foodcourt',policy:'yes',date:localDate(),time:'18:00',members,menu:'Pizza | Italian, cheese | 12\nRice bowl | Japanese, vegetables | 10',choices:'Italian\nJapanese\nMexican',slots:'Friday 18:00\nSaturday 18:00',responses:{},votes:{},availability:{}})}break;case 'clear':{
 if(!confirm('Delete all local profiles and plans?'))return;
 if(await save({version:1,friends:[],groups:[],plans:[]})){
  try{localStorage.removeItem(KEY)}catch{alert('Legacy backup could not be removed.')}
 }
 render();
 return;
 }
 case 'export-pending':if(pendingEdits)download('foodcircle-unsaved.json',JSON.stringify(pendingEdits,null,2),'application/json');return;
 case 'export':download('foodcircle.json',JSON.stringify(state,null,2),'application/json');return;case 'calendar':if(!p)return;download('foodcircle.ics',itineraryCalendar(p),'text/calendar');return;case 'share':if(!p)return;const summary=p.name+'\n'+p.date+' '+p.time+'\n'+p.venue+'\nOutside food: '+p.policy;try{await navigator.clipboard.writeText(summary);alert('Summary copied.')}catch{prompt('Copy gathering summary',summary)}return;}
 if(!next)return;
 if(await save(next)&&route&&location.hash===initialRoute)go(route);
 render();
 }catch(error){alert(error.message)}finally{busy=false}});
// Warn instead of silently replacing another tab's changes.
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){blocked=true;alert('FoodCircle changed in another tab. Export unsaved edits if needed, then reload.');render()}});
// Move keyboard focus out of the previous view when changing routes.
document.querySelector('.skip-link')?.addEventListener('click',event=>{event.preventDefault();app.focus()});
window.addEventListener('hashchange',()=>{render();app.focus({preventScroll:true});window.scrollTo(0,0)});render();app.removeAttribute('aria-busy');if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});

}
