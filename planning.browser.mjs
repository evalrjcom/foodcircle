import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const base=process.env.BASE_URL||'http://127.0.0.1:8000/';
const engine=process.env.BROWSER==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,executablePath:process.env.FOODCIRCLE_CHROMIUM});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.addInitScript(()=>Object.defineProperty(navigator,'share',{value:undefined}));
 const download=async label=>{
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:label,exact:true}).click();
  return readFile(await (await pending).path());
 };
 await page.goto(base+'#settings');
 await page.getByRole('button',{name:'Load sample friends'}).click();
 await page.waitForFunction(()=>!document.querySelector('[data-action=demo]'));
 const original=await download('Export SQLite');
 await page.getByRole('link',{name:'Check a backup'}).click();
 const file=page.getByLabel('Choose a JSON or SQLite backup to check');
 await file.setInputFiles({name:'export.sqlite',mimeType:'application/octet-stream',buffer:original});
 await page.getByText(/SQLite backup is readable.*3 profiles.*1 gatherings/).waitFor();
 await file.setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"version":1}')});
 await page.getByText(/Backup could not be read/).waitFor();

 await page.goto(base+'#settings');
 await page.getByRole('link',{name:'Save speed benchmark'}).click();
 await page.getByLabel('Fixture size').selectOption('100');
 await page.getByRole('button',{name:'Run benchmark'}).click();
 await page.getByText(/Median save/).waitFor({timeout:60000});
 const report=JSON.parse((await download('Download timing report')).toString());
 assert.equal(report.size,100);
 assert.equal(report.samples.length,5);
 assert.ok(report.samples.every(row=>row.encodeMs>=0&&row.commitMs>=0));
 await page.goto(base+'#settings');
 assert.deepEqual(await download('Export SQLite'),original);
 const scratch=await page.evaluate(async()=>typeof indexedDB.databases==='function'
  ?(await indexedDB.databases()).filter(db=>db.name?.startsWith('foodcircle-benchmark-')):[]);
 assert.deepEqual(scratch,[]);
 console.log('100-gathering benchmark totals (ms):',report.samples.map(row=>Math.round(row.encodeMs+row.commitMs)).join(', '));

 await page.goto(base+'#plans');
 await page.getByRole('link',{name:'Sample food court'}).click();
 await page.getByRole('link',{name:'Gathering toolkit'}).click();
 await page.getByRole('link',{name:'Ingredient verification history'}).click();
 await page.getByLabel('Dish', {exact:true}).fill('Rice bowl');
 await page.getByLabel('Question').selectOption('cross-contact');
 await page.getByLabel('Date confirmed').fill('2024-01-01');
 await page.getByLabel('Venue contact or source').fill('Kitchen manager');
 await page.getByLabel('Venue’s answer').fill('Shared work surface');
 await page.getByRole('button',{name:'Save verification'}).click();
 await page.getByText('Older confirmation.',{exact:false}).waitFor();
 await page.getByRole('link',{name:'Back to gathering'}).click();
 await page.getByRole('link',{name:'Gathering toolkit'}).click();
 await page.getByRole('link',{name:'Preview a reschedule'}).click();
 await page.getByLabel('New venue').fill('Updated venue');
 await page.getByRole('button',{name:'Preview changes'}).click();
 await page.getByRole('heading',{name:'Impact preview'}).waitFor();
 await page.getByLabel('New time').fill('19:30');
 await page.getByRole('heading',{name:'Impact preview'}).waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Preview changes'}).click();
 await page.getByText(/Reconfirm outside-food permissions/).waitFor();
 await page.getByRole('button',{name:'Apply reschedule'}).click();
 await page.getByRole('button',{name:'Share change card'}).waitFor();
 await page.reload();
 const shared=(await download('Share change card')).toString();
 assert.match(shared,/Updated time: .*19:30/);
 assert.match(shared,/Updated venue: Updated venue/);
 assert.doesNotMatch(shared,/Kitchen manager|Shared work surface|Alex/);
 await page.getByRole('link',{name:'Ingredient verification history'}).click();
 await page.getByText('Updated venue',{exact:true}).waitFor();
 assert.equal(await page.getByText('Shared work surface',{exact:false}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('Backup check, isolated benchmark, ingredient history and reschedule/change card passed.');
}finally{await browser.close()}
