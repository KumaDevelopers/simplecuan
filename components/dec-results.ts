import trades from '../lib/replay-dec.json';
import {monthlyPerformance,rollup} from '../lib/monthly-performance.mjs';
export {trades};
export const archive=monthlyPerformance(trades,[],'2026-12',1798608580);
export const pct=(v:number|null)=>v==null?'—':v.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
export const combinedWR=pct(rollup(archive).wr);
export const performanceTrades=trades.map(s=>({...s,engine:s.engine??'Golden'}));
export const winrate=({wins,n}:{wins:number,n:number})=>pct(n?100*wins/n:null);
