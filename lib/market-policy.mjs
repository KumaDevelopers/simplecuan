import {byId} from './instruments.mjs';
export function forexWeekday(t){
 const weekday=new Date((t+25200)*1000).getUTCDay();
 return weekday>=1&&weekday<=5;
}
export const day=t=>new Date((t+25200)*1000).toISOString().slice(0,10);
export const open=s=>['pending','active'].includes(s.status);
export const done=s=>['tp','sl','cut'].includes(s.status);
export const decimal=x=>Math.round(x*10)/10;
export const pip=id=>id==='BTCUSDT'?10:id==='XAUUSD' ? .1 : id.endsWith('JPY') ? .01 : .0001;
export function performance(rows,at){
 const recent=rows.filter(s=>done(s)&&Number.isFinite(s.r)&&s.resolvedAt<=at&&s.resolvedAt>at-604800)
 .sort((a,b)=>b.resolvedAt-a.resolvedAt);
 const sample=recent.slice(0,20);
 const days=[day(at),day(at-86400)].map(date=>{
  const cohort=recent.filter(s=>day(s.resolvedAt)===date);
  const n=cohort.length,wins=cohort.filter(s=>s.r>0).length;
  return {date,n,wins,wr:n?100*wins/n:null};
 });
 const wins=sample.filter(s=>s.r>0).length,n=sample.length;
 return {n,wins,days,wr:n?100*wins/n:null};
}
export function totals(rows){
 const closed=rows.filter(s=>done(s)&&Number.isFinite(s.pips));
 const count=fn=>closed.filter(fn).length,sum=fn=>decimal(closed.reduce((v,s)=>v+(fn(s)?s.pips:0),0));
 return {wr:closed.length?decimal(100*count(s=>s.r>0)/closed.length):null,n:closed.length,
 profit:sum(s=>s.pips>0),loss:sum(s=>s.pips<0),net:sum(()=>true),slPips:sum(s=>s.status==='sl'),
 tp:count(s=>s.status==='tp'),sl:count(s=>s.status==='sl'),cp:count(s=>s.status==='cut'&&s.r>0),cl:count(s=>s.status==='cut'&&s.r<0)};
}
export function distribute(previous,rows,now,blocked=[]){
 const today=day(now),byId=new Map(rows.map(s=>[s.id,s]));
 const selected=previous.map(s=>{
  const current=byId.get(s.id)??s;
  return {...current,sharedAt:s.sharedAt};
 })
 .filter(s=>open(s)||day(s.resolvedAt??s.sharedAt)===today||day(s.sharedAt)===today);
 const net=totals(selected.filter(s=>done(s)&&day(s.resolvedAt)===today)).net;
 const eligible=rows.filter(s=>((s.engine!=='Premium'&&byId[s.market]?.category!=='Forex')||forexWeekday(now))&&!blocked.includes(s.market)&&s.mode==='live'&&open(s)&&!s.directionHeld&&
  s.createdAt<=now&&now-s.createdAt<=180&&day(s.createdAt)===today&&
  (s.status!=='pending'||s.expiresAt>now)&&!previous.some(p=>p.id===s.id)&&Number.isFinite(s.score));
 eligible.sort((a,b)=>b.score-a.score||Number(b.engine==='Golden')-Number(a.engine==='Golden')||b.createdAt-a.createdAt);
 if(net<50&&!selected.some(open)&&eligible.length)selected.unshift({...eligible[0],sharedAt:now});
 return {rows:selected,day:today,net,remaining:decimal(Math.max(0,50-net))};
}
