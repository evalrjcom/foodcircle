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
