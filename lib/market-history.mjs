import {day,open,done,totals,decimal} from './market-policy.mjs';

const iso=t=>new Date(t).toISOString().slice(0,10);
const stamp=date=>Date.parse(date+'T00:00:00Z');
const shift=(date,n)=>iso(stamp(date)+n*86400000);
export function detailStart(at){
 const [year,month,date]=day(at).split('-').map(Number);
 const last=new Date(Date.UTC(year,month-3,0)).getUTCDate();
 return iso(Date.UTC(year,month-4,Math.min(date,last)));
}
export const midnight=date=>stamp(date)/1000-25200;
/** @returns {[string,string]} */
export function periodRange(mode,date){
 if(mode==='all'||!date)return ['',''];
 if(mode==='month'){
  const [y,m]=date.split('-').map(Number);
  return [date.slice(0,7)+'-01',iso(Date.UTC(y,m,0))];
 }
 if(mode==='week'){
  const monday=shift(date,-((new Date(stamp(date)).getUTCDay()+6)%7));
  return [monday,shift(monday,6)];
 }
 return [date,date];
}
export function movePeriod(mode,date,step){
 if(mode!=='month')return shift(date,step*(mode==='week'?7:1));
 const [y,m]=date.split('-').map(Number);
 return iso(Date.UTC(y,m-1+step,1));
}
export const inRange=(date,[start,end])=>!start||!!date&&date>=start&&date<=end;
export const eventDay=(s,basis)=>Number.isFinite(s[basis])?day(s[basis]):'';
export const keepDetail=(s,cut)=>open(s)||(s.resolvedAt??s.createdAt)>=cut;

// Archive only additive counters. Never average precomputed win rates.
export function counters(rows){
 const t=totals(rows);
 const wins=rows.filter(s=>done(s)&&Number.isFinite(s.pips)&&s.pips>0).length;
 const cancel=rows.filter(s=>['expired','cancelled'].includes(s.status)).length;
 const missing=rows.filter(s=>s.status==='unresolved').length;
 return {n:t.n,wins,tp:t.tp,sl:t.sl,cp:t.cp,cl:t.cl,profit:t.profit,loss:t.loss,slPips:t.slPips,cancel,missing};
}
export function combineStats(parts){
 const acc=counters([]);
 for(const part of parts)for(const key of Object.keys(acc))acc[key]+=part[key]??0;
 return {...acc,profit:decimal(acc.profit),loss:decimal(acc.loss),slPips:decimal(acc.slPips),
  net:decimal(acc.profit+acc.loss),wr:acc.n?decimal(100*acc.wins/acc.n):null};
}
export function summarizeExpired(rows){
 const sets=new Map();
 for(const s of rows){
  if(open(s))continue;
  for(const basis of ['createdAt','filledAt','resolvedAt']){
   const date=eventDay(s,basis);
   if(!date)continue;
   const key=[basis,date,s.market,s.timeframe].join('|');
   if(!sets.has(key))sets.set(key,{basis,date,market:s.market,timeframe:s.timeframe,rows:[]});
   sets.get(key).rows.push(s);
  }
 }
 return Array.from(sets.values(),({rows,...fields})=>({...fields,...counters(rows)}));
}
export function archiveBatch(previous,current,lastCutoff,cutoff){
 if(lastCutoff&&lastCutoff>=cutoff)return [];
 const from=lastCutoff?midnight(lastCutoff):-Infinity,to=midnight(cutoff);
 const byId=new Map();
 for(const s of [...previous,...current]){
  const end=s.resolvedAt??s.createdAt;
  if(!open(s)&&end>=from&&end<to)byId.set(s.id,s);
 }
 return summarizeExpired([...byId.values()]);
}
