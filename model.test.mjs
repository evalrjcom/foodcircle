import test from 'node:test';
import assert from 'node:assert/strict';
import {validBackup,validDate,validTime,allowedMode} from './model.mjs';
test('calendar input validation',()=>{assert.equal(validDate('2026-02-30'),false);assert.equal(validDate('2028-02-29'),true);assert.equal(validTime('24:00'),false);assert.equal(validTime('18:30'),true)});
test('outside food permissions',()=>{for(const p of ['no','unknown'])for(const m of ['bring','share','delivery'])assert.equal(allowedMode(m,p),false);assert.equal(allowedMode('social','unknown'),true);assert.equal(allowedMode('bring','yes'),true)});
test('backup validation',()=>{const n={version:1,friends:[{id:'a',name:'A',likes:'',avoid:'',diet:'',allergy:'',budget:20}],groups:[],plans:[]};assert.equal(validBackup(n),true);n.groups.push({id:'g',name:'G',members:['bad']});assert.equal(validBackup(n),false);n.groups[0].members=['a','a'];assert.equal(validBackup(n),false);n.groups[0].members=['a'];assert.equal(validBackup(n),true);n.friends[0].budget=-1;assert.equal(validBackup(n),false)});
test('nested response validation',()=>{const n={version:1,friends:[{id:'a',name:'A',likes:'',avoid:'',diet:'',allergy:'',budget:20}],groups:[],plans:[{id:'p',name:'Dinner',venue:'Home',menu:'',choices:'',slots:'',mode:'fixed',policy:'yes',date:'2026-12-12',time:'18:00',members:['a'],responses:{a:{mode:'bring',food:'Soup',arrival:'17:45',notes:''}},votes:{},availability:{}}]};assert.equal(validBackup(n),true);n.plans[0].responses.a=null;assert.equal(validBackup(n),false)});
test('malformed preference objects are rejected without coercing to strings',()=>{
 const snapshot={version:1,friends:[{id:'a',name:'A',likes:'',avoid:'',diet:'',allergy:'',budget:20,
  spicy:{toString:'invalid'}}],groups:[],plans:[]};
 assert.equal(validBackup(snapshot),false);
});
