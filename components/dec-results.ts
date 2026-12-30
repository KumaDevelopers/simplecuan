import trades from '../lib/replay-dec.json';
import {monthlyPerformance,performanceRows,rollup} from '../lib/monthly-performance.mjs';
export {trades};

export const pct=(v:number|null)=>v==null?'—':v.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';

export const performanceTrades=trades.map(s=>({...s,engine:s.engine??'Golden'}));
export const winrate=({wins,n}:{wins:number,n:number})=>pct(n?100*wins/n:null);

export function decemberResults(rows:unknown[],at:number){
 const results=performanceRows(rows,performanceTrades,at).filter(s=>Number.isFinite(s.pips)&&s.resolvedAt<Date.parse('2027-01-01T00:00:00+07:00')/1000);
 const parts=monthlyPerformance(results,[],'2026-12',at);
 return {results,parts,combinedWR:pct(rollup(parts).wr)};
}
