import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMenuText} from './menu-import.mjs';
test('format explicit menu prices without guessing ingredients',()=>{const r=normalizeMenuText('Tacos .... $12.50\nSoup $5\nSalad | greens | 8\nCombo 12\nMarket price');assert.equal(r.converted,2);assert.equal(r.text,'Tacos |  | 12.50\nSoup |  | 5.00\nSalad | greens | 8\nCombo 12\nMarket price')});
test('keep ambiguous prices and already formatted text unchanged',()=>{const v='Pizza $10–$20\nTea |  | 3.00\n$3';assert.equal(normalizeMenuText(v).text,v)});
test('preserve prices with no separator and parse long OCR text',()=>{
 const original='x'.repeat(60000)+' $5 and up';
 assert.equal(normalizeMenuText(original).text,original);
 assert.equal(normalizeMenuText('Side$5\nSoup. $5\nSoup....$5').text,'Side$5\nSoup. |  | 5.00\nSoup |  | 5.00');
});
