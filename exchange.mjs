import {validBackup,newId} from './model.mjs?v=039';
// Portable packages are intentionally copies, not synchronization or account invitations.
// Whitelist export fields: never include meal history, notes, ratings or expenses.
function publicProfile(f,restrictions){
 return {id:f.id,name:f.name,likes:f.likes,avoid:restrictions?f.avoid:'',diet:restrictions?f.diet:'',allergy:restrictions?f.allergy:'',budget:25}
}
export function makePackage(state,kind,key,restrictions=false){
 let friends=[],groups=[],plans=[];
 if(kind==='friend'){const f=state.friends.find(x=>x.id===key);if(!f)throw Error('Friend not found');friends=[f]}
 else if(kind==='circle'){const g=state.groups.find(x=>x.id===key);if(!g)throw Error('Circle not found');groups=[{id:g.id,name:g.name,members:[...g.members]}];friends=state.friends.filter(f=>g.members.includes(f.id))}
 else if(kind==='gathering'){const p=state.plans.find(x=>x.id===key);if(!p)throw Error('Gathering not found');friends=state.friends.filter(f=>p.members.includes(f.id));plans=[{id:p.id,name:p.name,venue:p.venue,mode:p.mode,policy:'unknown',date:p.date,time:p.time,offset:p.offset||'',duration:p.duration||60,cuisine:p.cuisine||'',stops:p.stops||'',menu:p.menu,choices:p.choices,slots:p.slots,members:[...p.members],responses:{},votes:{},availability:{},...(p.itinerary?{itinerary:p.itinerary.map(({id,name,address,date,time,duration,attendees})=>({id,name,address,date,time,duration,attendees}))}:{})}]}
 else throw Error('Unknown package type');
 const payload={version:1,friends:friends.map(f=>publicProfile(f,restrictions)),groups,plans};
 if(!validBackup(payload))throw Error('Invalid selected records');
 return {format:'foodcircle-share',version:1,kind,restrictions:Boolean(restrictions),payload}
}
export function inspectPackage(pkg){
 if(!pkg||pkg.format!=='foodcircle-share'||pkg.version!==1||!['friend','circle','gathering'].includes(pkg.kind)||typeof pkg.restrictions!=='boolean'||!validBackup(pkg.payload))throw Error('Invalid FoodCircle share package');
 const p=pkg.payload;
 if((pkg.kind==='friend'&&(p.friends.length!==1||p.groups.length||p.plans.length))||(pkg.kind==='circle'&&(p.groups.length!==1||p.plans.length))||(pkg.kind==='gathering'&&(p.plans.length!==1||p.groups.length)))throw Error('Unexpected package contents');
 const linked=p.groups[0]?.members||p.plans[0]?.members;
 if(linked&&(linked.length!==p.friends.length||p.friends.some(f=>!linked.includes(f.id))))throw Error('Unexpected unrelated profiles');
 return {kind:pkg.kind,friends:p.friends.length,groups:p.groups.length,plans:p.plans.length,restrictions:pkg.restrictions}
}
export function mergePackage(state,pkg,generateId=newId){
 inspectPackage(pkg);if(!validBackup(state))throw Error('Invalid local data');
 // Rebuild from the whitelist even for untrusted incoming files. Never overwrite local IDs.
 const clean=makePackage(pkg.payload,pkg.kind,pkg.kind==='friend'?pkg.payload.friends[0].id:pkg.kind==='circle'?pkg.payload.groups[0].id:pkg.payload.plans[0].id,pkg.restrictions).payload;
 const used=new Set([...state.friends,...state.groups,...state.plans].map(x=>x.id));
 const fresh=()=>{const id=generateId();if(used.has(id))throw Error('Duplicate generated ID');used.add(id);return id};
 const mapping=new Map(clean.friends.map(f=>[f.id,fresh()]));
 const friends=clean.friends.map(f=>({...f,id:mapping.get(f.id)}));
 const groups=clean.groups.map(g=>({...g,id:fresh(),members:g.members.map(m=>mapping.get(m))}));
 const plans=clean.plans.map(p=>({...p,id:fresh(),members:p.members.map(m=>mapping.get(m)),
  // Stop attendance references the copied profiles, never the original device's IDs.
  ...(p.itinerary?{itinerary:p.itinerary.map(stop=>({...stop,attendees:stop.attendees.map(m=>mapping.get(m))}))}:{})
 }));
 const result={...state,friends:[...state.friends,...friends],groups:[...state.groups,...groups],plans:[...state.plans,...plans]};
 if(!validBackup(result))throw Error('Import exceeds local limits or is invalid');
 return result
}
// User-supplied durations only; carry dates across midnight in venue-local wall time.
export function pickupPlan(date,arrival,travel,prep){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(arrival))return null;
 if(![travel,prep].every(v=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=720))return null;
 const base=Date.parse(date+'T'+arrival+':00Z');if(!Number.isFinite(base)||new Date(base).toISOString().slice(0,10)!==date)return null;
 const display=ms=>new Date(ms).toISOString().slice(0,16).replace('T',' ');
 return {orderBy:display(base-(travel+prep)*60000),pickupBy:display(base-travel*60000),arrival:display(base)}
}
