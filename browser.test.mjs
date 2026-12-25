import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const engine=process.env.BROWSER==='webkit'?webkit:chromium;
const base=process.env.BASE_URL||'http://127.0.0.1:8000/';
const browser=await engine.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 if(process.env.FORCE_WORKER_FAILURE==='1')await page.addInitScript(()=>{window.Worker=class{constructor(){throw Error('Simulated worker startup failure')}}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto(base+'launch-042.html'+(process.env.FORCE_WORKER_FAILURE==='1'||process.env.FORCE_WORKER==='1'?'?db=worker':'?db=main'));
 await page.getByRole('heading',{name:'Good food. Better company.'}).waitFor();
 assert.equal(await page.getByRole('link',{name:'Home',exact:true}).getAttribute('aria-current'),'page');
 await page.getByRole('link',{name:'Skip to content'}).focus();
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'app');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);

 await page.goto(base+'launch-042.html'+(process.env.FORCE_WORKER_FAILURE==='1'||process.env.FORCE_WORKER==='1'?'?db=worker':'?db=main')+'#settings');
 await page.getByRole('button',{name:'Load sample friends'}).click();
 await page.waitForFunction(()=>!document.querySelector('[data-action=demo]'));
 await page.reload();
 await page.getByRole('heading',{name:'Your data'}).waitFor();
 if(process.env.BROWSER==='webkit'||process.env.FORCE_WORKER_FAILURE==='1')await page.getByText('Compatibility mode (main thread)',{exact:false}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Load sample friends'}).count(),0);
 await page.locator('[data-form=browse] button').click();
 await page.waitForFunction(()=>document.querySelector('.data-preview')?.textContent.includes('Alex'));
 await page.goto(base+'#plans');
 await page.getByRole('link',{name:'Sample food court'}).click();
 await page.getByRole('heading',{name:'Individual meal coordination'}).waitFor();
 const meal=page.locator('[data-form=meal]').first();
 await meal.locator('[name=mode]').selectOption('bring');
 await meal.locator('[name=food]').fill('Pizza');
 await meal.locator('[name=cost]').fill('12.50');
 await meal.locator('[name=arrival]').fill('00:15');
 await meal.locator('[name=travel]').fill('30');
 await meal.locator('[name=prep]').fill('15');
 await meal.getByRole('button',{name:'Save meal plan'}).click();
 await page.getByText('Total entered: $12.50',{exact:true}).waitFor();
 await page.getByText(/Alex · order by .*23:30 · pick up by .*23:45/).waitFor();
 await page.locator('[data-form=feedback]').first().locator('[name=note]').fill('Great gathering');
 await page.locator('[data-form=feedback]').first().getByRole('button',{name:'Save feedback'}).click();
 await page.waitForFunction(()=>document.body.textContent.includes('average from 1 ratings'));
 await page.getByText('Schedule & coordination',{exact:true}).waitFor();
 await page.locator('a[href^="#edit/"]').click();
 await page.locator('[name=slots]').fill('2028-02-29 19:30');
 await page.getByRole('button',{name:'Save gathering'}).click();
 await page.locator('[data-form=multi]').first().getByRole('checkbox').check();
 await page.locator('[data-form=multi]').first().getByRole('button').click();
 await page.getByText('2028-02-29 19:30 · 1/3',{exact:false}).first().waitFor();
 await page.getByRole('button',{name:'Use 2028-02-29 19:30'}).click();
 await page.getByRole('button',{name:'Preview changes'}).click();
 await page.getByRole('button',{name:'Apply reschedule'}).click();
 await page.getByRole('link',{name:'Back to gathering'}).click();
 await page.waitForFunction(()=>document.querySelector('main')?.textContent.includes('2028-02-29 19:30'));
 await page.goto(base+'#discover');
 await page.getByText('Great gathering',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Search',exact:true}).click();
 await page.locator('#restaurant-results').getByText(/1 gatherings.*5\.0\/5/).waitFor();
 await page.getByRole('button',{name:'Spin preference matches'}).click();
 await page.waitForFunction(()=>document.querySelector('[role=status]')?.textContent.startsWith('Try '));
 await page.goto(base+'#simulate');
 await page.getByRole('button',{name:'Run simulation'}).click();
 await page.getByText('0/3 have positive text-based preference matches.',{exact:false}).waitFor();
 await page.goto(base+'#concierge');
 await page.locator('[name=request]').fill('Plan a potluck');
 await page.getByRole('button',{name:'Suggest a plan'}).click();
 await page.getByRole('link',{name:'Review and schedule'}).click();
 assert.equal(await page.locator('[name=mode]').inputValue(),'potluck');
 await page.locator('[name=menu]').fill('Pizza .... $12.50');
 await page.getByRole('button',{name:'Format pasted menu prices'}).click();
 assert.equal(await page.locator('[name=menu]').inputValue(),'Pizza |  | 12.50');

 if(process.env.FORCE_WORKER_FAILURE!=='1'){
  const image=await page.evaluate(()=>{
   const canvas=document.createElement('canvas');
   canvas.width=720;canvas.height=136;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,720,136);
   ctx.font='bold 56px sans-serif';
   ctx.fillStyle='black';ctx.fillText('Pizza $12.50',24,88);
   return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#menu-photo').setInputFiles({name:'menu.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  await page.getByText('Review every line before saving', {exact:false}).waitFor({timeout:85000});
  await page.getByRole('img',{name:'Original menu photo for review'}).waitFor();
  assert.match(await page.locator('[name=menu]').inputValue(),/Pizza.*12\.50[\s\S]*Pizza.*12\.50/i);
 }
 await page.goto(base+'#pickup');
 await page.getByRole('button',{name:'Calculate timeline'}).click();
 await page.getByText('Order by:',{exact:false}).waitFor();
 await page.goto(base+'#exchange');
 await page.getByRole('heading',{name:'Share with friends'}).waitFor();

 await page.goto(base+'#friends');
 await page.getByRole('link',{name:'Edit',exact:true}).first().click();
 await page.getByRole('button',{name:'Show Food Passport QR'}).click();
 await page.getByRole('img',{name:'Food Passport QR code'}).waitFor();
 const link=await page.getByRole('link',{name:'Open or copy passport link'}).getAttribute('href');
 await page.goto(link);
 await page.getByText(/Alex · 1 friends/).waitFor();
 await page.getByRole('button',{name:'Import as new copies'}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('h2')].filter(h=>h.textContent==='Alex').length===2);
 // Two adapters share a database, and a stale tab cannot overwrite newer data with a restore.
 const revision=await page.evaluate(async()=>{
  const {openMainStore}=await import('./db-client.mjs?v=042');
  const first=await openMainStore();
  const second=await openMainStore();
  const snapshot=await first.load();
  const stale=await second.load();
  snapshot.friends[0].name='Updated in another tab';
  await first.save(snapshot);
  try{await second.save(stale);return false}catch(error){
   return /Another tab/.test(error.message)&&(await second.load()).friends[0].name==='Updated in another tab';
  }
 });
 assert.equal(revision,true);
 // The stale editor must keep its last committed view and offer the attempted edit separately.
 await page.getByRole('link',{name:'Edit',exact:true}).first().click();
 await page.locator('[name=name]').fill('Unsaved profile edit');
 await page.getByRole('button',{name:'Save passport'}).click();
 await page.getByRole('alert').getByText(/Could not save/).waitFor();
 assert.notEqual(await page.locator('[name=name]').inputValue(),'Unsaved profile edit');
 await page.goto(base+'#settings');
 const download=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export unsaved edits'}).click();
 const draft=JSON.parse(await readFile(await (await download).path(),'utf8'));
 assert.equal(draft.friends[0].name,'Unsaved profile edit');
 await page.reload();
 await page.goto(base+'#friends');
 await page.getByRole('heading',{name:'Updated in another tab'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Mobile viewport smoke test passed.');
}finally{await browser.close()}
