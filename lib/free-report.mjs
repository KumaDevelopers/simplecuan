import {day,publicResult,decimal} from './market-policy.mjs';
export const dateShift=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
export const monday=date=>dateShift(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
export function report(rows,start,end,now){
 const days=[],seen=new Set();
 for(let date=start;date<=end;date=dateShift(date,1))days.push({date,n:0,net:0});
 for(const s of rows){
  if(!publicResult(s)||s.resolvedAt>now)continue;
  const row=days.find(x=>x.date===day(s.resolvedAt)),key=JSON.stringify([s.market,s.mode,s.id,s.sharedAt]);
  if(!row||seen.has(key))continue;
  seen.add(key);row.n++;row.net=decimal(row.net+s.pips);
 }
 return {start,end,days,n:days.reduce((n,d)=>n+d.n,0),net:decimal(days.reduce((n,d)=>n+d.net,0))};
}
export function monthReport(rows,month,now){
 const start=month+'-01',end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10);
 const {days,...total}=report(rows,start,end,now),weeks=[];
 for(const d of days){
  if(!weeks.length||monday(d.date)===d.date)weeks.push({start:d.date,end:d.date,n:0,net:0});
  const w=weeks.at(-1);w.end=d.date;w.n+=d.n;w.net=decimal(w.net+d.net);
 }
 return {...total,weeks,asOf:day(now)};
}
