import {counters,combineStats} from './market-history.mjs';
import {day,done} from './market-policy.mjs';
import {symbols} from './sentiment.mjs';
import {firstDay,seasonRows} from './market-december.mjs';
export function monthlyPerformance(rows,history,month,at){
 const all=seasonRows(rows).filter(x=>done(x)&&Number.isFinite(x.resolvedAt)&&x.resolvedAt<=at&&day(x.resolvedAt).slice(0,7)===month);
 const archive=history.filter(x=>x.date>=firstDay&&x.basis==='resolvedAt'&&x.date.slice(0,7)===month);
 return symbols.map(market=>({market,...combineStats([counters(all.filter(x=>x.market===market)),...archive.filter(x=>x.market===market)])}));
}
export function rollup(parts){
 const n=parts.reduce((a,x)=>a+x.n,0),wins=parts.reduce((a,x)=>a+x.wins,0);
 return {n,wins,wr:n?wins*100/n:null};
}

// December snapshot ends at 12:29:40 WIB. Only append later outcomes, keyed by signal.
export const snapshotEnd=1798608580;
export function performanceRows(rows,benchmark,at=Infinity){
 const settled=rows.filter(s=>done(s)&&s.resolvedAt>snapshotEnd&&s.resolvedAt<=at);
 const combined=seasonRows([...benchmark.filter(s=>s.resolvedAt<=at),...settled]);
 return [...combined,...rows.filter(s=>!done(s))];
}
