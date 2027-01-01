import {calendarImpactLevel} from './calendar-impact.mjs';
export function impactQueue(rows,now){
 const rank=e=>e.actual!=null?2:e.timePrecision!=='exact'?1:e.scheduledAt*1000>now?0:2;
 return rows.filter(e=>calendarImpactLevel(e.importance)===3)
   .sort((a,b)=>rank(a)-rank(b)||(rank(a)===2?-1:1)*(a.scheduledAt-b.scheduledAt));
}
