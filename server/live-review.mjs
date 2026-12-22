import {reviewVersion} from '../lib/live-review.mjs';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import {done} from '../lib/market-policy.mjs';

export function replayFill(s,frames,asOf,options){
 const version=reviewVersion(s),market=byId[s.market],gold=s.market==='XAUUSD';
 const at=s.fillObservedAt;
 if(!version||!Number.isFinite(at)||at<s.createdAt||at>asOf||!Number.isFinite(s.resolvedAt))return null;
 const originalPips=goldenRealizedAmount(s,market)?.value;
 if(!Number.isFinite(originalPips))return null;
 // The exit rules operate after the observed fill. Same-candle TP/SL has priority in both engines.
 let p={...s,version};
 if(s.version!==version&&s.resolvedAt!==at){
  p={...p,status:'active',lastEvaluatedAt:at,exit:null,r:null,resolvedAt:null,ambiguous:false};
  for(const k of ['adaptive4664','closeTrail4664','swing4664','trailingStop','trailingExit','nearTargetExit','nearTargetProtection','structureExit','sessionExit','conflictExit','resolution','outcomeTimeframe','goldPressure','directionHeld'])delete p[k];
  if(gold)Object.assign(p,{profitProtection:true,goldNearTargetGuard:true});
  else p.nonGoldProtection=true;
  const tf=gold&&s.executionTimeframe==='1m'?'1m':'5m',step=tf==='1m'?60:300;
  // Bounded windows preserve the normal engine caps. Require continuous observed execution bars.
  const bars=(frames[tf]??[]).filter(b=>b.closed&&b.time>=at&&b.end<=asOf);
  for(let i=0;i<bars.length&&p.status==='active';){
   if(bars[i].time!==p.lastEvaluatedAt)return null;
   let j=i;
   while(j+1<bars.length&&j-i<59&&bars[j+1].time===bars[j].end)j++;
   if(bars[j].end!==bars[i].time+(j-i+1)*step)return null;
   const end=bars[j].end;
   const input=Object.fromEntries(Object.entries(frames).map(([k,bs])=>[k,bs.filter(b=>b.closed&&b.end<=end)]));
   const report=evaluateGoldenSignals({market,frames:input,asOf:end,costs:s.costs,mode:'live',previousSignals:[p],
     options:{...options,goldIntraday28:gold,exitReviewOnly:true}});
   p=report.signals.find(x=>x.id===s.id);
   if(!p||p.lastEvaluatedAt<=bars[i].time)return null;
   i=j+1;
  }
 }
 if(!done(p)||!Number.isFinite(p.exit)||!Number.isFinite(p.r)||p.resolvedAt>asOf)return null;
 const {status,exit,resolvedAt,r,trailingStop,resolution,ambiguous,trailingExit,nearTargetExit,structureExit,sessionExit,conflictExit}=p;
 return {version,originalAt:s.resolvedAt,originalVersion:s.version,originalPips,status,exit,resolvedAt,r,
  trailingStop,resolution,ambiguous,trailingExit,nearTargetExit,structureExit,sessionExit,conflictExit,
  pips:goldenRealizedAmount(p,market).value};
}
export function liveBook(rows,prior,frames,asOf,options){
 const book={};
 for(const s of rows){
  if(!reviewVersion(s))continue;
  const old=prior?.[s.id];
  try{
   const r=old?.originalAt===s.resolvedAt&&old?.originalVersion===s.version?old:replayFill(s,frames,asOf,options);
   if(r)book[s.id]=r;
  }catch{console.warn('Incomplete historical LIVE review',s.market,s.createdAt)}
 }
 return book;
}
