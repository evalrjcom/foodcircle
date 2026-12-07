// Keep ambiguous OCR text intact. Scan each line once, then parse only its trailing price.
export function normalizeMenuText(input){
 let converted=0;
 const lines=String(input??'').split(/\r?\n/).map(line=>{
  const text=line.trim();
  const dollar=text.lastIndexOf('$');
  if(dollar<1||text.includes('|')||text.indexOf('$')!==dollar)return text;
  const prefix=text.slice(0,dollar);
  const price=text.slice(dollar+1).trimStart();
  if(!/^\d{1,5}(?:\.\d{1,2})?$/.test(price)||Number(price)>10000)return text;
  const trimmed=prefix.trimEnd();
  let end=trimmed.length;
  while(end>0&&trimmed[end-1]==='.')end--;
  const dotted=trimmed.length-end>=2;
  if(!dotted&&trimmed.length===prefix.length)return text;
  const name=(dotted?trimmed.slice(0,end):trimmed).trimEnd();
  if(!name)return text;
  converted++;
  return name+' |  | '+Number(price).toFixed(2);
 }).filter(Boolean);
 return {text:lines.join('\n'),converted};
}
