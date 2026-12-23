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
export const isCancel=s=>['expired','cancelled'].includes(s.status);
// The default outcome view buckets current open orders at the last feed
// observation. It cannot reconstruct historic open positions from a final ledger.
/** @param {any} s @param {string} basis @param {number|null} [asOf] */
export function eventDay(s,basis,asOf=null){
 if(basis==='resolvedAt'&&open(s)){
  return Number.isFinite(asOf)&&Number.isFinite(s.createdAt)&&s.createdAt<=asOf?day(asOf):'';
 }
 if(Number.isFinite(s[basis]))return day(s[basis]);
 // Some older cancel records only retain their release date. Do not infer
 // a fill or exit, and do not let these records disappear from date filters.
 if(basis==='resolvedAt'&&isCancel(s)){
  const at=Number.isFinite(s.cancelledAt)?s.cancelledAt:s.createdAt;
  return Number.isFinite(at)?day(at):'';
 }
 return '';
}
/** @template T @param {T[]} rows @param {string} basis @param {string[]} range @param {number} asOf @returns {T[]} */
export function marketPeriodRows(rows,basis,range,asOf){
 return rows.filter(s=>inRange(eventDay(s,basis,asOf),range));
}
/** @template T @param {T[]} rows @returns {T[][]} */
export function marketPeriodGroups(rows){
 return [rows.filter(open),rows.filter(done),rows.filter(isCancel),rows.filter(s=>!open(s)&&!done(s)&&!isCancel(s))];
}
const terminalAt=s=>Number.isFinite(s.resolvedAt)?s.resolvedAt:isCancel(s)&&Number.isFinite(s.cancelledAt)?s.cancelledAt:s.createdAt;
export const keepDetail=(s,cut)=>open(s)||terminalAt(s)>=cut;

// Archive only additive counters. Never average precomputed win rates.
export function counters(rows){
 const t=totals(rows);
 const wins=rows.filter(s=>done(s)&&Number.isFinite(s.pips)&&s.pips>0).length;
 const cancel=rows.filter(isCancel).length;
 const missing=rows.filter(s=>s.status==='unresolved').length;
 return {active:rows.filter(s=>s.status==='active').length,pending:rows.filter(s=>s.status==='pending').length,n:t.n,wins,tp:t.tp,sl:t.sl,cp:t.cp,cl:t.cl,profit:t.profit,loss:t.loss,slPips:t.slPips,cancel,missing};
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
  const end=terminalAt(s);
  if(!open(s)&&end>=from&&end<to)byId.set(s.id,s);
 }
 return summarizeExpired([...byId.values()]);
}
