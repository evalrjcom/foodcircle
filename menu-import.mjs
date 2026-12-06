// Format explicit trailing USD prices. Never infer ingredients or dietary suitability.
// Preserve already-structured lines and ambiguous text so the host can review them.
export function normalizeMenuText(input){
 let converted=0;
 const lines=String(input??'').split(/\r?\n/).map(line=>{
  const s=line.trim();if(!s||s.includes('|'))return s;
  const m=s.match(/^(.+?)\s*(?:\.{2,}\s*|\s+)\$\s*(\d{1,5}(?:\.\d{1,2})?)$/);
  if(!m||!m[1].trim()||Number(m[2])>10000)return s;
  converted++;return m[1].trim()+' |  | '+Number(m[2]).toFixed(2)
 }).filter(Boolean);
 return {text:lines.join('\n'),converted}
}
