// Compatibility-safe UUID generation. Never substitute Math.random for persistent IDs.
export function newId(){if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20)}
// Validation for both disk and imported data.
export const validTime=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
export const allowedMode=(m,p)=>['venue','bring','delivery','share','before','social','later','decline'].includes(m)&&(p==='yes'||!['bring','delivery','share'].includes(m));
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string';
const optionalText=x=>x===undefined||str(x);
const ratingValue=x=>x===undefined||((typeof x==='string'||typeof x==='number')&&['1','2','3','4','5'].includes(String(x)));
const sid=x=>str(x)&&/^[a-zA-Z0-9-]{1,80}$/.test(x)&&!['constructor','prototype'].includes(x);
const unique=a=>new Set(a).size===a.length;
function validPlanning(plan){
 const history=plan.ingredientChecks;
 const change=plan.lastScheduleChange;
 const schedule=value=>obj(value)&&validDate(value.date)&&validTime(value.time)&&str(value.offset)&&str(value.venue);
 const timing=value=>value===null||obj(value)&&['orderBy','pickupBy','arrival'].every(key=>str(value[key]));
 return (history===undefined||Array.isArray(history)&&history.length<=300&&history.every(item=>
  obj(item)&&sid(item.id)&&['venue','dish','source','details'].every(key=>str(item[key]))&&
  ['ingredients','cross-contact'].includes(item.kind)&&validDate(item.date))&&unique(history.map(item=>item.id)))
  &&(change===undefined||obj(change)&&schedule(change.before)&&schedule(change.after)
   &&Array.isArray(change.pickupChanges)&&change.pickupChanges.length<=1000&&change.pickupChanges.every(item=>
    obj(item)&&sid(item.id)&&timing(item.before)&&timing(item.after)));
}
// Optional toolkit data rides in existing SQLite payloads, with no schema migration.
function validToolkit(plan){
 const notes=plan.venueDetails, stops=plan.itinerary;
 return (plan.hostId===undefined||plan.hostId===''||plan.members.includes(plan.hostId))
  &&(notes===undefined||obj(notes)&&validDate(notes.date)&&['confirmedBy','outsideFood','accessibility','parking'].every(k=>str(notes[k])))
  &&(stops===undefined||Array.isArray(stops)&&stops.length<=30&&stops.every(stop=>obj(stop)&&sid(stop.id)
   &&str(stop.name)&&str(stop.address)&&validDate(stop.date)&&validTime(stop.time)&&Number.isInteger(stop.duration)
   &&stop.duration>=15&&stop.duration<=1440&&Array.isArray(stop.attendees)&&unique(stop.attendees)
   &&stop.attendees.every(id=>plan.members.includes(id)))&&unique(stops.map(stop=>stop.id)))
  &&optionalText(plan.supplies)
  &&(plan.shoppingDone===undefined||Array.isArray(plan.shoppingDone)&&unique(plan.shoppingDone)&&plan.shoppingDone.every(str));
}
export function validBackup(n){
 if(!obj(n)||n.version!==1||!['friends','groups','plans'].every(k=>Array.isArray(n[k])&&n[k].length<=1000))return false;
 if(!n.friends.every(f=>obj(f)&&sid(f.id)&&['name','likes','avoid','diet','allergy'].every(k=>str(f[k]))&&f.name.trim()&&['mood','wishlist','hostVolunteer'].every(k=>optionalText(f[k]))&&['spicy','adventurous','healthy','sweet','savory'].every(k=>ratingValue(f[k]))&&Number.isFinite(f.budget)&&f.budget>=0&&f.budget<=10000)||!unique(n.friends.map(f=>f.id)))return false;
 const known=new Set(n.friends.map(f=>f.id));
 const members=a=>Array.isArray(a)&&unique(a)&&a.every(x=>known.has(x));
 const record=(r,m,pred)=>obj(r)&&Object.entries(r).every(([k,v])=>m.includes(k)&&pred(v));
 return unique(n.groups.map(g=>g?.id))&&n.groups.every(g=>obj(g)&&sid(g.id)&&str(g.name)&&members(g.members))&&unique(n.plans.map(p=>p?.id))&&n.plans.every(p=>obj(p)&&sid(p.id)&&['name','venue','menu','choices','slots'].every(k=>str(p[k]))&&['fixed','group','byof','potluck','foodcourt','progressive'].includes(p.mode)&&['yes','no','unknown'].includes(p.policy)&&validDate(p.date)&&validTime(p.time)&&members(p.members)&&validToolkit(p)&&validPlanning(p)&&record(p.responses,p.members,r=>obj(r)&&['mode','food','arrival','notes'].every(k=>str(r[k]))&&(!r.mode||allowedMode(r.mode,'yes'))&&optionalText(r.picker)&&(r.servings===undefined||r.servings===''||str(r.servings)&&/^\d{1,3}$/.test(r.servings)&&Number(r.servings)>0)&&(!r.arrival||validTime(r.arrival))&&(r.pickupDate===undefined||r.pickupDate===''||validDate(r.pickupDate))&&['travel','prep'].every(k=>r[k]===undefined||r[k]===''||str(r[k])&&/^\d{1,3}$/.test(r[k])&&Number(r[k])<=720)&&(r.cost===undefined||r.cost===''||typeof r.cost==='string'&&/^\d+(?:\.\d{1,2})?$/.test(r.cost)&&Number(r.cost)<=10000))&&record(p.votes,p.members,str)&&record(p.availability,p.members,str)&&(!p.feedback||record(p.feedback,p.members,r=>obj(r)&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5&&str(r.note)))&&(!p.multiAvailability||record(p.multiAvailability,p.members,r=>Array.isArray(r)&&unique(r)&&r.every(str)))&&['cuisine','stops'].every(k=>optionalText(p[k]))&&(p.offset===undefined||p.offset===''||typeof p.offset==='string'&&/^[+-](?:0\d|1[0-4]):(?:00|15|30|45)$/.test(p.offset)&&(!/^[+-]14:/.test(p.offset)||p.offset.endsWith(':00')))&&(p.duration===undefined||p.duration===''||((typeof p.duration==='string'||typeof p.duration==='number')&&Number.isInteger(Number(p.duration))&&Number(p.duration)>=15&&Number(p.duration)<=1440)));
}

// Escape CR, LF and delimiters before exporting a calendar property.
export function escapeICS(v){return String(v??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')}
export function foldICS(line){let out='',size=0;const enc=new TextEncoder();for(const c of line){const len=enc.encode(c).length;if(size+len>75){out+='\r\n ';size=1}out+=c;size+=len}return out}
export function calendar(p,now=new Date()){
 if(!validDate(p.date)||!validTime(p.time))throw Error('Invalid event');
 const compact=iso=>iso.replace(/[-:]/g,'').split('.')[0];
 const timestamp=p.offset?Date.parse(p.date+'T'+p.time+':00'+p.offset):NaN;
 let start=p.date.replace(/-/g,'')+'T'+p.time.replace(':','')+'00';
 if(Number.isFinite(timestamp)){
  const iso=new Date(timestamp).toISOString();
  // iCalendar DATE-TIME requires a four-digit year even after applying the UTC offset.
  if(!validDate(iso.split('T')[0]))throw Error('Event offset puts its date outside the supported calendar range.');
  start=compact(iso)+'Z';
 }
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FoodCircle//MVP//EN','BEGIN:VEVENT',
  'UID:'+escapeICS(p.id)+'@foodcircle','DTSTAMP:'+compact(now.toISOString())+'Z','DTSTART:'+start,
  'DURATION:PT'+(Number(p.duration)||60)+'M','SUMMARY:'+escapeICS(p.name),'LOCATION:'+escapeICS(p.venue),
  'END:VEVENT','END:VCALENDAR'].map(foldICS).join('\r\n')+'\r\n';
}
// Avoid invalid references and keep menu results explicitly unverified.
export const uniqueLines=v=>[...new Set(String(v??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
export function pruneVotes(p){for(const k of Object.keys(p.multiAvailability||{})){if(!p.members.includes(k))delete p.multiAvailability[k];else p.multiAvailability[k]=p.multiAvailability[k].filter(v=>uniqueLines(p.slots).includes(v))}for(const [key,source] of [['votes','choices'],['availability','slots']])for(const k of Object.keys(p[key]))if(!p.members.includes(k)||!uniqueLines(p[source]).includes(p[key][k]))delete p[key][k];return p}
export function upcoming(p,now=new Date()){if(p.offset){const stamp=Date.parse(p.date+'T'+p.time+':00'+p.offset);if(Number.isFinite(stamp))return stamp>=now.getTime()}const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');const time=[String(now.getHours()).padStart(2,'0'),String(now.getMinutes()).padStart(2,'0')].join(':');return p.date+'T'+p.time>=date+'T'+time}
