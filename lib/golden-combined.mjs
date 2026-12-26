import {reviewedLive} from './live-review.mjs';
import {replace21} from './day21.mjs';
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
 return replace21([...unique.values()],state.replayReport?.adjusted21,state.market?.id);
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

import {auditBars} from './gold-audit-bars.mjs';
import {goldM5ReleaseIssue} from './golden-engine.mjs';
import {goldenWibDay} from './golden-daily.mjs';

export const reviewDay='2026-12-16';
const barIndex=new Map(auditBars.map((b,i)=>[b.end,i]));
const impulse=new Map();
export function inReview(s){
 return s.market==='XAUUSD' && goldenWibDay(s.createdAt)===reviewDay && !isOpenGoldenSignal(s);
}
// Apply after matching counterparts. A rejected setup must not return via replay.
// Keep missing inputs visible and distinguish these from verified passes.
export function reviewDecision(s){
 if(!inReview(s)||s.timeframe!=='5m')return {reason:null,missing:false};
 const i=barIndex.get(s.sourceClosedAt);
 if(!Number.isFinite(s.score))return {reason:null,missing:true};
 if(s.score<90)return {reason:goldM5ReleaseIssue(s,auditBars,i),missing:false};
 if(i==null||i<15||s.sourceClosedAt>s.createdAt||auditBars[i-1].end!==auditBars[i].time)
   return {reason:null,missing:true};
 const key=i+':'+s.side;
 if(!impulse.has(key))impulse.set(key,goldM5ReleaseIssue(s,auditBars,i));
 return {reason:impulse.get(key),missing:false};
}
export function reviewedRows(state){
 return reviewedLive(combinedRows(state),state.liveReviews).filter(s=>!reviewDecision(s).reason);
}

import {seasonRows} from './market-december.mjs';
export const currentRows=state=>seasonRows(combinedRows(state));
