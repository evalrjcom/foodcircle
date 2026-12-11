import {uniqueLines,validDate,validTime} from './model.mjs?v=041';
import {menuIdeas,fairness} from './engines.mjs?v=041';
const terms=v=>[...new Set(String(v??'').normalize('NFKC').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean))];
export const cuisines=['Italian','Japanese','Mexican','Korean','Thai','Indian','Mediterranean','Vietnamese','Chinese','American','Ethiopian','French'];
export function tasteDNA(f){return ['spicy','adventurous','healthy','sweet','savory'].map(k=>({label:k,value:Math.max(0,Math.min(5,Number(f[k]??3)||0))}))}
export function foodRescue(f,p){const ideas=menuIdeas(f,p.menu,f.mood);return {ideas,hasMatch:ideas.some(x=>x.score>0),alternatives:p.policy==='yes'?['Bring a preferred meal','Pick up nearby','Order delivery','Eat beforehand','Join socially']:['Ask about menu modifications','Eat beforehand','Join socially if permitted'],warning:'Menu suggestions are unverified. Confirm ingredients and cross-contact with the provider.'}}
export function fairRanking(friends,choices,plans){
 // Each friend's history and preferences are invariant across venue candidates.
 const preferences=friends.map(friend=>{
  const {average}=fairness(friend,plans);
  return {weight:average===null?1:1+(5-Math.max(1,Math.min(5,average)))/4,
   likes:terms(friend.likes),excluded:[...terms(friend.avoid),...terms(friend.allergy)]};
 });
 const totalWeight=preferences.reduce((sum,friend)=>sum+friend.weight,0);
 return uniqueLines(choices).map(choice=>{
  const name=choice.normalize('NFKC').toLowerCase();
  const matches=preferences.filter(friend=>!friend.excluded.some(term=>name.includes(term))&&friend.likes.some(term=>name.includes(term)));
  const weight=matches.reduce((sum,friend)=>sum+friend.weight,0);
  return {choice,matches:matches.length,total:friends.length,weighted:totalWeight?Math.round(100*weight/totalWeight):0};
 }).sort((a,b)=>b.weighted-a.weighted||b.matches-a.matches);
}
export function scheduleOptions(p){return uniqueLines(p.slots).map(slot=>({slot,count:p.members.filter(id=>Array.isArray(p.multiAvailability?.[id])?p.multiAvailability[id].includes(slot):p.availability?.[id]===slot).length})).sort((a,b)=>b.count-a.count)}
export const validOffset=v=>typeof v==='string'&&/^[+-](?:0\d|1[0-4]):(?:00|15|30|45)$/.test(v)&&(!/^[+-]14:/.test(v)||v.endsWith(':00'));
export function eventTime(p){if(!validDate(p.date)||!validTime(p.time))return NaN;return Date.parse(p.date+'T'+p.time+':00'+(validOffset(p.offset)?p.offset:''))}
function occupiedTimes(plan){
 const stops=plan.mode==='progressive'&&plan.itinerary?.length?plan.itinerary:[plan];
 return stops.map(stop=>{
  const start=eventTime({...stop,offset:plan.offset});
  // A progressive dinner occupies each stop's actual attendees and time window.
  const members=(stop.attendees||plan.members).filter(id=>plan.responses?.[id]?.mode!=='decline');
  return {start,end:start+Number(stop.duration||60)*60000,members,name:stop===plan?plan.name:stop.name};
 });
}
export function scheduleOverlaps(plan,plans,{includeStops=false}={}){
 const intervals=occupiedTimes(plan);
 const compare=(a,b,other)=>{
  if(!(a.start<b.end&&b.start<a.end))return [];
  const members=a.members.filter(id=>b.members.includes(id));
  return members.length?[{stop:a.name,other,otherStop:b.name,members}]:[];
 };
 const overlaps=plans.filter(other=>other.id!==plan.id).flatMap(other=>occupiedTimes(other).flatMap(b=>
  intervals.flatMap(a=>compare(a,b,other))
 ));
 // Compare each pair once so a guest double-booked within an itinerary is visible.
 if(includeStops)intervals.forEach((a,index)=>{
  for(let i=index+1;i<intervals.length;i++)overlaps.push(...compare(a,intervals[i],plan));
 });
 return overlaps;
}
export function conflicts(plan,plans){
 return [...new Set(scheduleOverlaps(plan,plans).map(overlap=>overlap.other))];
}
export function splitExpenses(p){const entries=p.members.map(id=>({id,cents:p.responses?.[id]?.cost==null||p.responses[id].cost===''?null:Math.round(Number(p.responses[id].cost)*100)})).filter(x=>Number.isSafeInteger(x.cents)&&x.cents>=0);const total=entries.reduce((n,x)=>n+x.cents,0),share=entries.length?Math.floor(total/entries.length):0;return {total,entries:entries.map((x,i)=>({...x,share:share+(i<total-share*entries.length?1:0)}))}}
export function discoveries(state){const reviewed=state.plans.filter(p=>Object.keys(p.feedback||{}).length);const tags=new Set(reviewed.flatMap(p=>terms(p.cuisine)));return {reviewed:reviewed.length,cuisines:[...tags],challenge:cuisines.filter(c=>!tags.has(c.toLowerCase())),wish:[...new Set(state.friends.flatMap(f=>uniqueLines(f.wishlist)))]}}
export function concierge({request,friends,venue,policy,menu,plans=[]}){const q=String(request??'').toLowerCase();const mode=/potluck|shared dish/.test(q)?'potluck':/food court/.test(q)?'foodcourt':/progressive/.test(q)?'progressive':/bring|byof|takeout/.test(q)?'byof':venue?'fixed':'group';return {mode,options:fairRanking(friends,cuisines.join('\n'),plans).filter(x=>x.matches>0&&x.weighted>0).slice(0,3),people:friends.map(f=>{const rescue=foodRescue(f,{menu,policy});return {name:f.name,...rescue,ideas:personalizedIdeas(f,menu,plans)}}),note:venue?(policy==='yes'?'Keep the host venue and coordinate individual meals.':'Confirm venue permission before planning pickup, delivery or shared dishes.'):'Choose a venue together, then confirm menu and venue rules.'}}
export function roulette(rows,random=Math.random){const eligible=rows.filter(x=>x.matches>0&&x.weighted>0);return eligible.length?eligible[Math.min(eligible.length-1,Math.floor(random()*eligible.length))]:null}

// Ratings influence taste ordering, never ingredient safety or explicit restrictions.
export function learnedDishes(friend,plans,exclude=''){
 const data=new Map();
 for(const p of plans){if(p.id===exclude||!p.members.includes(friend.id))continue;const r=p.feedback?.[friend.id],meal=p.responses?.[friend.id];if(!Number.isInteger(r?.rating)||r.rating<1||r.rating>5||!meal?.food?.trim()||!['venue','bring','delivery','share'].includes(meal.mode))continue;
 const name=meal.food.trim().normalize('NFKC'),key=name.toLowerCase();const item=data.get(key)||{name,count:0,sum:0};item.count++;item.sum+=r.rating;data.set(key,item)}
 return [...data.values()].map(x=>({name:x.name,count:x.count,average:x.sum/x.count})).sort((a,b)=>b.average-a.average||b.count-a.count)
}
export function personalizedIdeas(friend,menu,plans,exclude=''){
 const history=new Map(learnedDishes(friend,plans,exclude).map(item=>[item.name.toLowerCase(),item]));
 // Rank the complete eligible set before truncating; explicit avoid/budget rules win.
 return menuIdeas(friend,menu,friend.mood,Infinity).map(x=>{const h=history.get(x.name.trim().normalize('NFKC').toLowerCase());const boost=h?(h.average-3)*Math.min(h.count,3)/3:0;const tags=new Set(x.tags.toLowerCase().split(/[,;]+/).map(t=>t.trim()));const taste=['spicy','healthy','sweet','savory'].reduce((sum,k)=>sum+(tags.has(k)?(Number(friend[k]??3)-3)*0.25:0),0);return {...x,history:h||null,rank:x.score+boost+taste}}).sort((a,b)=>b.rank-a.rank||b.score-a.score).slice(0,5)
}
// Share favorites by default; restrictions require explicit consent.
export function passportSummary(friend,includeRestrictions=false){
 const out=['FoodCircle • '+friend.name,'Favorites: '+(friend.likes||'Not specified')];
 if(includeRestrictions)out.push('Avoid: '+(friend.avoid||'Not specified'),'Diet: '+(friend.diet||'Not specified'),'Allergies: '+(friend.allergy||'Not specified'),'Confirm ingredient and cross-contact details independently.');
 return out.join('\n')
}
