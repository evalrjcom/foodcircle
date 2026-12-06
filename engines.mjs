import {uniqueLines,allowedMode} from './model.mjs';
const terms=v=>[...new Set(String(v??'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean))];
const has=(s,t)=>s.includes(t);
// Host menu syntax: dish | cuisine/tags/ingredients | price. Unknown prices stay unknown.
// Text matching is preference guidance, never evidence of allergen absence.
export function menuIdeas(friend,menu,mood=''){
 const likes=[...new Set([...terms(friend.likes),...terms(mood)])],avoid=terms(friend.avoid),allergy=terms(friend.allergy);
 return uniqueLines(menu).map(line=>{const [name,tags='',priceText='']=line.split('|').map(x=>x.trim());const text=(name+' '+tags).toLowerCase();const price=/^\$?\d+(?:\.\d{1,2})?$/.test(priceText)?Number(priceText.replace('$','')):null;return {name,tags,price,score:likes.filter(t=>has(text,t)).length,conflict:[...avoid,...allergy].some(t=>has(text,t)),overBudget:price!==null&&price>friend.budget}}).filter(x=>x.name&&!x.conflict&&!x.overBudget).sort((a,b)=>b.score-a.score||Number(a.price===null)-Number(b.price===null)).slice(0,5)
}
export function venueRanking(friends,choices){return uniqueLines(choices).map(choice=>{const s=choice.toLowerCase();const scores=friends.map(f=>terms(f.avoid).some(t=>has(s,t))?0:terms(f.likes).some(t=>has(s,t))?1:0);return {choice,matches:scores.reduce((a,b)=>a+b,0),total:friends.length}}).sort((a,b)=>b.matches-a.matches)}
export function coordination(plan){const entries=plan.members.map(id=>({id,...(plan.responses[id]||{})}));const valid=entries.filter(x=>allowedMode(x.mode,plan.policy)&&x.mode!=='decline');const contributions=valid.filter(x=>x.mode==='share'&&x.food?.trim());const counts=new Map();for(const x of contributions){const k=x.food.trim().toLowerCase();counts.set(k,(counts.get(k)||0)+1)}return {planned:valid.length,declined:entries.filter(x=>x.mode==='decline').length,unplanned:entries.length-valid.length-entries.filter(x=>x.mode==='decline').length,duplicates:[...counts].filter(([,n])=>n>1).map(([k])=>k),timeline:valid.filter(x=>x.arrival).sort((a,b)=>a.arrival.localeCompare(b.arrival))}}
export function fairness(friend,plans){const past=plans.filter(p=>p.members.includes(friend.id)&&p.feedback?.[friend.id]&&Number.isFinite(p.feedback[friend.id].rating));return {count:past.length,average:past.length?past.reduce((s,p)=>s+p.feedback[friend.id].rating,0)/past.length:null}}
