import test from 'node:test';
import assert from 'node:assert/strict';
import {fairRanking,foodRescue,scheduleOptions,validOffset,conflicts,splitExpenses,roulette,concierge} from './features.mjs';
const f={id:'a',name:'A',likes:'pizza',avoid:'',allergy:'peanut',budget:20};
const p={id:'p',date:'2026-12-12',time:'18:00',offset:'-08:00',duration:60,members:['a','b'],slots:'Friday\nSaturday',multiAvailability:{a:['Friday','Saturday']},availability:{b:'Friday'},responses:{a:{cost:'10.01'},b:{cost:'10'}}};
test('multiple slots',()=>assert.equal(scheduleOptions(p)[0].count,2));
test('offset and overlap',()=>{assert.equal(validOffset('-08:00'),true);assert.equal(validOffset('+14:45'),false);assert.equal(conflicts(p,[{...p,id:'q',time:'18:30'}]).length,1)});
test('cents preserve total',()=>{const s=splitExpenses(p);assert.equal(s.entries.reduce((n,x)=>n+x.share,0),2001)});
test('rescue respects outside food',()=>assert.equal(foodRescue(f,{menu:'',policy:'no'}).alternatives.includes('Bring a preferred meal'),false));
test('fairness and roulette',()=>{const r=fairRanking([f],'Pizza\nSoup',[]);assert.equal(roulette(r,()=>0).choice,'Pizza')});
test('local concierge',()=>assert.equal(concierge({request:'potluck',friends:[f],venue:'Home',policy:'yes',menu:''}).mode,'potluck'));

test('known conflict is not rewarded in fairness score',()=>{const r=fairRanking([{...f,likes:'peanut',allergy:'peanut'}],'Peanut',[]);assert.equal(r[0].weighted,0);assert.equal(roulette(r),null)});

import {learnedDishes,personalizedIdeas,passportSummary} from './features.mjs';
test('learned ratings improve ranking without overriding restrictions',()=>{const history=[{id:'old',members:['a'],responses:{a:{food:'Soup',mode:'venue'}},feedback:{a:{rating:5}}}];const friend={...f,likes:'',savory:5};assert.equal(learnedDishes(friend,history)[0].average,5);assert.equal(personalizedIdeas(friend,'Salad | vegetables | 8\nSoup | savory | 9\nPeanut soup | peanut | 8',history)[0].name,'Soup');assert.ok(!personalizedIdeas(friend,'Peanut soup | peanut | 8',history).length);assert.equal(learnedDishes(friend,history,'old').length,0)});
test('passport default excludes sensitive fields',()=>{const friend={...f,allergy:'peanuts',diet:'vegan',budget:20};assert.ok(!passportSummary(friend).includes('peanuts'));assert.ok(passportSummary(friend,true).includes('peanuts'));assert.ok(!passportSummary(friend,true).includes('Budget'))});
test('progressive conflicts use stop time, attendance and declines',()=>{
 const route={...p,mode:'progressive',itinerary:[
  {date:p.date,time:'18:00',duration:30,attendees:['b']},
  {date:p.date,time:'20:00',duration:60,attendees:['a']}
 ]};
 const others=[
  {...p,id:'wrong-guest',time:'18:00',members:['a']},
  {...p,id:'collision',time:'20:30',members:['a']},
  {...p,id:'declined',time:'20:30',members:['a'],responses:{a:{mode:'decline'}}}
 ];
 assert.deepEqual(conflicts(route,others).map(plan=>plan.id),['collision']);
});
test('normalization prevents a full-width allergen tag bypassing exclusions',()=>{
 const restaurant='ＰＥＡＮＵＴ pizza';
 assert.equal(fairRanking([f],restaurant,[])[0].weighted,0);
 assert.deepEqual(personalizedIdeas(f,'Pizza | ＰＥＡＮＵＴ | 8',[]),[]);
});
