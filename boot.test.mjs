import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{const page=await browser.newPage({serviceWorkers:'block'});
await page.route('**/app.js?v=035',route=>route.abort());
await page.goto('http://127.0.0.1:8000/start.html?db=main&v=035');
await page.getByText('Startup error:',{exact:false}).waitFor();
assert.equal(await page.getByRole('link',{name:'Recover saved data'}).count(),1);
await page.getByRole('link',{name:'Recover saved data'}).click();
await page.getByRole('heading',{name:'Database recovery'}).waitFor();
assert.equal(await page.getByRole('button',{name:'Download existing SQLite backup'}).count(),1);
}finally{await browser.close()}
