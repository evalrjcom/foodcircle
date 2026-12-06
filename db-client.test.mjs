import test from 'node:test';
import assert from 'node:assert/strict';
import {preferMainThread} from './db-client.mjs';
test('iOS and Safari compatibility mode',()=>{assert.equal(preferMainThread('Mozilla iPhone AppleWebKit Mobile Safari/604.1','iPhone',5),true);assert.equal(preferMainThread('Mozilla Macintosh AppleWebKit Safari/605.1','MacIntel',0),true);assert.equal(preferMainThread('Mozilla Macintosh Chrome/130 Safari/537.36','MacIntel',5),true);assert.equal(preferMainThread('Mozilla Chrome/130 Safari/537.36','Linux x86_64',0),false)});
