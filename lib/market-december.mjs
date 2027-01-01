export const firstDay='2026-12-01';
export const firstTime=Date.parse(firstDay+'T00:00:00+07:00')/1000;
export const removedMarkets=Object.freeze(['BNBUSDT','DOGEUSDT','EURJPY','GBPJPY','NZDUSD']);
export const listed=s=>!removedMarkets.includes(s.market);
export const inSeason=s=>listed(s)&&Number.isFinite(s.createdAt)&&s.createdAt>=firstTime;
export function seasonRows(rows){
 const unique=new Map();
 for(const s of rows){
  if(!inSeason(s))continue;
  const id=String(s.id).replace(/^sim23-[A-Z0-9]+-/,'').replace(/^gm3-sim:/,'gm3:');
  const key=s.market+'|'+id;
  if(!unique.has(key)||s.mode==='live')unique.set(key,s);
 }
 return [...unique.values()];
}
