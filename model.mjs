// Validation for both disk and imported data.
export const validTime=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
export const allowedMode=(m,p)=>['venue','bring','delivery','share','before','social','later','decline'].includes(m)&&(p==='yes'||!['bring','delivery','share'].includes(m));
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string';
const sid=x=>str(x)&&/^[a-zA-Z0-9-]{1,80}$/.test(x)&&!['constructor','prototype'].includes(x);
const unique=a=>new Set(a).size===a.length;
export function validBackup(n){
 if(!obj(n)||n.version!==1||!['friends','groups','plans'].every(k=>Array.isArray(n[k])&&n[k].length<=1000))return false;
 if(!n.friends.every(f=>obj(f)&&sid(f.id)&&['name','likes','avoid','diet','allergy'].every(k=>str(f[k]))&&f.name.trim()&&Number.isFinite(f.budget)&&f.budget>=0&&f.budget<=10000)||!unique(n.friends.map(f=>f.id)))return false;
 const known=new Set(n.friends.map(f=>f.id));
 const members=a=>Array.isArray(a)&&unique(a)&&a.every(x=>known.has(x));
 const record=(r,m,pred)=>obj(r)&&Object.entries(r).every(([k,v])=>m.includes(k)&&pred(v));
 return unique(n.groups.map(g=>g?.id))&&n.groups.every(g=>obj(g)&&sid(g.id)&&str(g.name)&&members(g.members))&&unique(n.plans.map(p=>p?.id))&&n.plans.every(p=>obj(p)&&sid(p.id)&&['name','venue','menu','choices','slots'].every(k=>str(p[k]))&&['fixed','group','byof','potluck'].includes(p.mode)&&['yes','no','unknown'].includes(p.policy)&&validDate(p.date)&&validTime(p.time)&&members(p.members)&&record(p.responses,p.members,r=>obj(r)&&['mode','food','arrival','notes'].every(k=>str(r[k]))&&(!r.mode||allowedMode(r.mode,'yes'))&&(!r.arrival||validTime(r.arrival)))&&record(p.votes,p.members,str)&&record(p.availability,p.members,str));
}
