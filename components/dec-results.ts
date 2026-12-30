import snapshot from '../lib/dec-report.json';
import trades from '../lib/replay-dec.json';
import {monthlyPerformance,rollup} from '../lib/monthly-performance.mjs';
export {snapshot,trades};
export const replay=monthlyPerformance(trades,[],'2026-12',1798608580);
export const pct=(v:number|null)=>v==null?'—':v.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
export const previous=pct(rollup(snapshot).wr),latest=pct(rollup(replay).wr);
