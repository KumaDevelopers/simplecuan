import {goldDisplayReplay} from './gold-shared-history.mjs';
import {liveGoldenCounterparts,isOpenGoldenSignal,isGoldenOutcome} from './golden-display.mjs';
import {goldBookConflictFrames,goldBookVisible} from './golden-book-direction.mjs';
import {goldenDailyReport} from './golden-daily.mjs';
import {summarizeGoldenSignals,GOLDEN_FRAMES} from './golden-engine.mjs';

export function combinedRows(state){
 const live=state.signals.filter(s=>!s.reverseAtActivation);
 const replay=goldDisplayReplay(state).filter(s=>!s.reverseAtActivation);
 const duplicates=liveGoldenCounterparts(live,replay);
 const unique=new Map(live.map(s=>[s.id,s]));
 for(const s of replay){
   const existing=duplicates.get(s.id)??unique.get(s.id);
   if(existing){
     if(existing.status!=='unresolved'||!isGoldenOutcome(s)||!Number.isFinite(s.r))continue;
     unique.delete(existing.id);
   }
   unique.set(s.id,s);
 }
 return [...unique.values()];
}
export function combinedDaily(rows,asOf){
 return goldenDailyReport(rows,asOf,summarizeGoldenSignals,'combined',GOLDEN_FRAMES);
}
export function statusGroups(state,rows){
 const held=goldBookConflictFrames(state.signals,state.replayReport?.signals??[]);
 const sorted=rows.slice().sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 return {
  open:goldBookVisible(sorted.filter(s=>isOpenGoldenSignal(s)&&!s.directionHeld),held),
  closed:sorted.filter(s=>isGoldenOutcome(s)&&Number.isFinite(s.r)),
  cancel:sorted.filter(s=>['cancelled','expired'].includes(s.status))
 };
}
