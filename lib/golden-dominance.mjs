import {cryptoPair} from "./crypto-units.mjs";
import {frames,validBar} from './instruments.mjs';
import {effectiveGoldenStop} from './golden-xau-trailing.mjs';

const open=s=>s.status==='active'||s.status==='pending';
const enabled=s=>s.market==='XAUUSD'||cryptoPair(s.market);
const other=side=>side==='buy'?'sell':'buy';
export const intendedSide=s=>s.reverseAtActivation && s.status==='pending'?other(s.side):s.side;
const clean=n=>Number(n.toFixed(8));
const score=s=>Number.isFinite(s.score)?s.score:-1;
const active=s=>Number(s.status==='active');
const started=s=>s.fillObservedAt??s.filledAt??s.createdAt;
// A resting limit cannot close a filled position. Compare scores directly
// within the same state, with the earlier commitment winning equal scores.
function best(rows,vote){
 return [...rows].sort((a,b)=>active(b)-active(a)||score(b)-score(a)||
    started(a)-started(b)||vote(intendedSide(b)).aligned-vote(intendedSide(a)).aligned||
    a.id.localeCompare(b.id))[0];
}
function retire(s,winner,at,observation){
 const conflictExit={signalId:winner.id,timeframe:winner.timeframe,side:intendedSide(winner)};
 const detail='Dominasi '+conflictExit.side.toUpperCase()+' '+winner.timeframe+' skor '+score(winner)+' terhadap skor '+score(s)+'.';
 if(s.status==='pending'&&!Number.isFinite(s.filledAt)){
   if(at>(s.validFrom??s.createdAt)){
     if(!observation || observation.at>at || observation.at<s.lastEvaluatedAt)return null;
     const b=observation.bar;
     if(!b.closed && ((s.sourcePlan?.side??s.side)==='buy'?b.low<=s.entry:b.high>=s.entry))return null;
   }
   return {...s,status:'cancelled',cancelledAt:at,resolvedAt:at,lastEvaluatedAt:at,conflictExit,
     resolution:detail+' Limit lawan dibatalkan sebelum fill.'};
 }
 if(s.status!=='active'||!observation||!Number.isFinite(s.filledAt))return null;
 const {bar,at:observedAt,frame}=observation;
 if(!validBar(bar)||!Number.isFinite(observedAt)||observedAt>at||
   observedAt<Math.max(s.fillObservedAt??s.filledAt,s.lastEvaluatedAt))return null;
 const d=s.side==='buy'?1:-1,stop=effectiveGoldenStop(s);
 if(d*(bar.close-stop)<=0||d*(s.tp-bar.close)<=0)return null;
 if(!bar.closed&&(d>0?bar.low<=stop||bar.high>=s.tp:bar.high>=stop||bar.low<=s.tp))return null;
 const fee=s.costs||{},slip=fee.slippage||0,cost=(fee.spread||0)+(fee.commission||0);
 const risk=s.riskWithCosts||(Math.abs(s.entry-s.sl)+cost+slip);
 if(!(risk>0))return null;
 const exit=clean(bar.close-d*slip),r=clean((d*(exit-s.entry)-cost)/risk);
 return {...s,status:'cut',resolvedAt:at,lastEvaluatedAt:at,exit,r,outcomeTimeframe:frame,
   conflictExit:{...conflictExit,observedAt,price:bar.close},resolution:detail+' Posisi virtual ditutup setelah biaya.'};
}
// The caller commits all changes together only after the ordinary setup gates pass.
export function directionPlan(signal,rows,vote,quote){
 const deny=reason=>({reason,changes:[]});
 if(!enabled(signal))return {changes:[]};
 const at=signal.createdAt,side=intendedSide(signal);
 const existing=rows.filter(s=>open(s)&&s.market===signal.market&&s.createdAt<=at);
 const rivals=existing.filter(s=>intendedSide(s)!==side);
 if(!rivals.length)return {changes:[]};
 const incumbent=best(rivals,vote);
 if(active(signal)<active(incumbent)||
    (active(signal)===active(incumbent)&&score(signal)<=score(incumbent)))
   return deny('Konflik arah: '+intendedSide(incumbent).toUpperCase()+' '+incumbent.timeframe+
     ' skor '+score(incumbent)+' dipertahankan. Kandidat lawan skor '+score(signal)+' ditolak.');
 const changes=rivals.map(s=>retire(s,signal,at,quote(s)));
 return changes.every(Boolean)?{changes}:deny('Konflik arah: tunggu bukti harga untuk posisi sebelumnya.');
}
// Fresh close only. Never invent a price or overwrite an observed TP/SL.
export function closedQuote(s,feeds,at){
 const tf=s.market==='XAUUSD'&&s.executionTimeframe==='1m'?'1m':'5m';
 const rows=feeds[tf]?.bars??feeds[tf]??[];
 if(feeds[tf]?.error||!Array.isArray(rows))return null;
 const bar=rows.findLast(b=>b.closed&&b.end<=at);
 if(!bar||at-bar.end>=frames[tf]||bar.end!==s.lastEvaluatedAt||!validBar(bar))return null;
 if(s.status==='pending'&&at>bar.end){
   const forming=rows.find(b=>!b.closed&&b.time===bar.end);
   if(!forming||!validBar(forming)||!Number.isFinite(feeds[tf].checkedAt)||Math.abs(feeds[tf].checkedAt-at)>2)return null;
   return {bar:forming,at,frame:tf};
 }
 return {bar,at:bar.end,frame:tf};
}
// Repair already-open checkpoints. An independent SIM cannot close a LIVE position.
export function reconcileDirection(rows,vote,at,quote,live=[]){
 const current=rows.filter(s=>enabled(s)&&open(s));
 if(!current.length)return rows;
 const pool=live.filter(s=>s.market===current[0].market&&open(s));
 const winner=best(pool.length?pool:current,vote);
 return rows.map(s=>{
   if(!open(s)||s.market!==winner.market)return s;
   if(intendedSide(s)===intendedSide(winner)){
     if(!s.directionHeld)return s;
     const next={...s};delete next.directionHeld;return next;
   }
   if(s.status==='active' && winner.status==='pending')return {...s,directionHeld:true};
   return retire(s,winner,at,quote(s))??{...s,directionHeld:true};
 });
}
