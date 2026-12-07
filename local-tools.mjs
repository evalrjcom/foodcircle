import {makePackage,inspectPackage} from './exchange.mjs?v=040';
import {validDate,validTime} from './model.mjs?v=040';

const scripts=new Map();
function loadScript(path){
 if(!scripts.has(path)){
  const pending=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=new URL(path,import.meta.url).href;
   const fail=()=>{clearTimeout(timer);script.remove();reject(Error('Local feature assets could not be loaded'))};
   const timer=setTimeout(fail,15000);
   script.onload=()=>{clearTimeout(timer);resolve()};
   script.onerror=fail;
   document.head.append(script);
  }).catch(error=>{scripts.delete(path);throw error});
  scripts.set(path,pending);
 }
 return scripts.get(path);
}

export async function recognizeMenu(file,progress,signal){
 if(!file||file.size===0||file.size>12*1024*1024||!/^image\//.test(file.type)){
  throw Error('Choose a supported image up to 12 MB');
 }
 // Downsample before sending pixels to WASM to keep OCR usable on mobile.
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((resolve,reject)=>{
   const finish=error=>{
    signal?.removeEventListener('abort',cancel);
    image.onload=null;
    image.onerror=null;
    error?reject(error):resolve();
   };
   const cancel=()=>{finish(Error('Image recognition cancelled'));image.removeAttribute('src')};
   if(signal?.aborted){cancel();return}
   signal?.addEventListener('abort',cancel,{once:true});
   image.onload=()=>finish();
   image.onerror=()=>finish(Error('Image could not be opened. Try a JPEG, PNG or screenshot'));
   image.src=url;
  });
  const scale=Math.min(1,1800/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Image processing is unavailable');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);

  await loadScript('./vendor/ocr/tesseract.min.js');
  if(signal?.aborted)throw Error('Image recognition cancelled');
  const asset=path=>new URL('./vendor/ocr/'+path,import.meta.url).href;
  let worker;
  let rejectWorker;
  const error=new Promise((_,reject)=>{rejectWorker=reject});
  const abort=()=>rejectWorker(Error('Image recognition cancelled'));
  signal?.addEventListener('abort',abort,{once:true});
  try{
   const startup=globalThis.Tesseract.createWorker('eng',1,{
    workerPath:asset('worker.min.js'),
    corePath:asset('tesseract-core-lstm.wasm.js'),
    langPath:asset(''),
    workerBlobURL:false,
    cacheMethod:'none',
    // Tesseract reports some setup failures through this callback instead of its promise.
    errorHandler:message=>rejectWorker(Error(String(message))),
    logger:message=>{
     if(!signal?.aborted&&message.status==='recognizing text')progress(Math.round(message.progress*100));
    }
   }).then(async ready=>{
    if(signal?.aborted)await ready.terminate();
    return ready;
   });
   worker=await Promise.race([startup,error]);
   const {data}=await Promise.race([worker.recognize(canvas),error]);
   return data.text.trim();
  }finally{
   signal?.removeEventListener('abort',abort);
   if(worker)await worker.terminate();
  }
 }finally{URL.revokeObjectURL(url)}
}

// Put only the opted-in passport fields in a URL fragment, which the server never receives.
export function passportCode(friend,restrictions=false){
 const fields=[friend.name,friend.likes];
 if(restrictions)fields.push(friend.avoid,friend.diet,friend.allergy);
 const bytes=new TextEncoder().encode(JSON.stringify(fields));
 if(bytes.length>900)throw Error('Passport is too long for a QR code. Use a share file.');
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export function passportFromCode(code){
 if(!/^[A-Za-z0-9_-]{1,1200}$/.test(code))throw Error('Invalid passport link');
 const bytes=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const fields=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!Array.isArray(fields)||![2,5].includes(fields.length)||!fields.every(v=>typeof v==='string')){
  throw Error('Invalid passport fields');
 }
 const [name,likes,avoid='',diet='',allergy='']=fields;
 const friend={id:'passport',name,likes,avoid,diet,allergy,budget:25};
 const pkg=makePackage({version:1,friends:[friend],groups:[],plans:[]},'friend',friend.id,fields.length===5);
 inspectPackage(pkg);
 return pkg;
}

export async function drawPassportQR(canvas,link){
 await loadScript('./vendor/qrcode.js');
 // Byte mode with a four-module quiet zone works with the stock iPhone camera.
 const qr=globalThis.qrcode(0,'M');
 qr.addData(link);
 qr.make();
 const count=qr.getModuleCount();
 canvas.width=canvas.height=(count+8)*4;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('QR image rendering is unavailable');
 ctx.fillStyle='white';
 ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='black';
 for(let row=0;row<count;row++){
  for(let col=0;col<count;col++){
   if(qr.isDark(row,col))ctx.fillRect((col+4)*4,(row+4)*4,4,4);
  }
 }
}

export function datedSlot(value){
 const [,date,time]=value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})$/)||[];
 return validDate(date)&&validTime(time)?{date,time}:null;
}

export function restaurantHistory(plans,query=''){
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const results=new Map();
 for(const plan of plans){
  const venue=plan.venue.trim();
  if(!venue)continue;
  const key=venue.toLowerCase();
  const entry=results.get(key)||{venue,cuisines:new Set(),visits:0,ratings:0,total:0};
  if(plan.cuisine?.trim())entry.cuisines.add(plan.cuisine.trim());
  entry.visits++;
  for(const review of Object.values(plan.feedback||{})){
   entry.ratings++;
   entry.total+=review.rating;
  }
  results.set(key,entry);
 }
 return [...results.values()].map(({venue,cuisines,visits,ratings,total})=>({
  venue,cuisine:[...cuisines].join(', '),visits,average:ratings?total/ratings:null
 })).filter(x=>terms.every(term=>(x.venue+' '+x.cuisine).toLowerCase().includes(term)))
  .sort((a,b)=>(b.average??0)-(a.average??0)||b.visits-a.visits||a.venue.localeCompare(b.venue));
}
