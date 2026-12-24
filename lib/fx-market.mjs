import {day,open,done} from './market-policy.mjs';
const date='2026-12-22';
const onDay=t=>Number.isFinite(t)&&day(t)===date;
export function fxSnapshot(report){
 const rows=report?.models?.find(m=>m.model==='4.6.55')?.rows;
 if(!Array.isArray(rows)||!rows.length||!Number.isFinite(report.end)||
    !rows.every(s=>s.mode==='technical-replay'&&s.engine==='Premium'&&s.version==='4.6.55'&&onDay(s.createdAt)&&
      (!done(s)||(Number.isFinite(s.pips)&&s.resolvedAt<=report.end))))throw Error('Replay tidak lengkap');
 return {end:report.end,rows,partial:!!report.partial};
}
// Presentation only. A replay must never become a pending or active live signal.
export function marketRows(rows,snapshot,source,basis='resolvedAt'){
 if(source==='live')return rows.filter(s=>s.mode==='live');
 const base=source?rows.filter(s=>s.mode===source):rows;
 const hasDec23Sim=base.some(s=>s.engine==='Premium'&&s.mode==='technical-replay'&&s.version==='4.6.69'&&day(s.createdAt)==='2026-12-23');
 const withoutOldDec23=hasDec23Sim?base.filter(s=>!(s.engine==='Premium'&&s.mode==='live'&&(day(s.createdAt)==='2026-12-23'||(basis!=='createdAt'&&day(s[basis])==='2026-12-23')))):base;
 if(!snapshot)return withoutOldDec23;
 const keep=withoutOldDec23.filter(s=>s.engine!=='Premium'||open(s)||
  !(onDay(s.createdAt)||(basis!=='createdAt'&&onDay(s[basis]))));
 const history=snapshot.rows.filter(s=>!open(s)).map(s=>({...s,id:'dec22-sim-'+s.id}));
 return [...keep,...history];
}
