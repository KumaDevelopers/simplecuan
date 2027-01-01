import {stepBTC,legacyOpen,btcVersion} from './btc-h1-trail.mjs';
import {belowTarget} from '../lib/market-selection.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {decemberBooks} from './pair-december.mjs';
import {pairRules} from "../lib/pair-rules.mjs";
import {firstDay,firstTime,inSeason,seasonRows} from '../lib/market-december.mjs';
import {liveBook} from './live-review.mjs';
import {reviewVersion} from '../lib/live-review.mjs';
import {goldRollback} from '../lib/golden-engine.mjs';
import {detailStart,midnight,keepDetail} from '../lib/market-history.mjs';
import {performance as recentPerformance} from "../lib/market-policy.mjs";
import {combinedRows} from "../lib/golden-combined.mjs";
import {btcReplayKey,restoreBtcReplay} from './btc-replay-cache.mjs';
import {extendBtcHistory,btcDepth} from './btc-history.mjs';
import {history} from './market-feed.mjs';
import {getFundamentalSnapshot} from './fundamentals.mjs';
import {byId,frames as seconds} from '../lib/instruments.mjs';
import {GOLDEN_FRAMES,evaluateGoldenSignals,defaultForexTargetProfile,candleLimit,summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {backfill,replayGoldWindows} from './gold-replay.mjs';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';
import {goldNewsWindows,rememberGoldenNews} from '../lib/golden-news-protection.mjs';
import {buildMacroContext} from '../lib/fundamentals.mjs';
import {applyDollarTrend,measureDollarTrend} from '../lib/dollar-context.mjs';
import {reconcileDirection,closedQuote} from '../lib/golden-dominance.mjs';
import {goldenDailyReport} from '../lib/golden-daily.mjs';
import {retainGoldSimArchives} from '../lib/gold-shared-history.mjs';
import {recoveredGoldBooks} from './gold-history-recovered.mjs';

export {history};

// These checkpoints use the same format. Resume their positions, never reuse an old computed report as a new one.
export function compatibleCheckpoint(symbol,version){
 return (symbol.endsWith('USDT')&&version==='4.6.71')||version===goldenStrategyVersion(symbol)||version===goldenStrategyVersion(symbol,-Infinity);
}
const btcGuardRevision=4;
const goldGuardRevision=3;
function canResumeBtc(prior,at){
 const old=prior?.replayReport;
 return prior?.btcGuardRevision===btcGuardRevision&&compatibleCheckpoint('BTCUSDT',old?.version)&&old.evaluatedAt<=at&&at-old.evaluatedAt<7200&&
   old.coverage?.['5m']?.status==='ready'&&Number.isFinite(old.coverage['5m'].lastClosedAt);
}
export async function scanMarket(symbol,prior){
 const gold=symbol==='XAUUSD',market=byId[symbol],frames={};
 const restore=gold && (prior?.goldGuardRevision!==goldGuardRevision || !compatibleCheckpoint(symbol,prior?.replayReport?.version) || Date.now()/1000-prior.replayReport.evaluatedAt>=7200);
 // Fetch a full seven-calendar-day window plus warmup on first recovery;
 // normal checkpoint catch-up only requests the missing time + warmup.
 const checkpoint=compatibleCheckpoint(symbol,prior?.replayReport?.version)?prior.replayReport.evaluatedAt:null;
 const gap=Number.isFinite(checkpoint)?Math.min(7*86400,Math.max(0,Date.now()/1000-checkpoint)):7*86400;
 const depth=Object.fromEntries(['1m','5m','15m','30m','1h','4h'].map(tf=>[tf,180+Math.ceil(gap/seconds[tf])]));
 const keys=gold?[...GOLDEN_FRAMES,'1m']:GOLDEN_FRAMES;
 const [snapshot,dxy]=await Promise.all([
   getFundamentalSnapshot({env:process.env}).catch(()=>null),
   gold?history('DXY','1h',48).catch(()=>[]):[],
   ...keys.map(async tf=>{
     const target=gold?(restore?(depth[tf]??180):180):400;
     const limit=Math.min(target,1000);
     const old=prior?.frames?.[tf];
     if(!restore && old?.bars.length && tf!=='1m' && tf!=='5m' && old.nextCheckAt>Date.now()/1000){
       frames[tf]=old.bars;
       return;
     }
     const rows=await history(symbol,tf,limit).catch(err=>{
       if(limit<=180||!gold)throw err;
       return history(symbol,tf,180);
     });
     frames[tf]=restore ? await backfill(tf,rows,target,history) : rows;
   })
 ]);
 if(symbol==='BTCUSDT'&&!prior?.btcTrailSince&&!canResumeBtc(prior,Date.now()/1000))await Promise.all(Object.keys(btcDepth).map(async tf=>{
   frames[tf]=await extendBtcHistory(tf,frames[tf],history);
 }));
 const now=Date.now()/1000;
 const data=calculate(symbol,prior,frames,snapshot,dxy,now);
 // Extend the review copy only. Normal scan limits and order execution stay unchanged.
 if(now>=(prior?.reviewRetryAt??0)){
  const missing=data.report.signals.filter(s=>reviewVersion(s)&&!data.liveReviews[s.id]&&Number.isFinite(s.fillObservedAt));
  if(missing.length){
   const oldest=Math.min(...missing.map(s=>s.fillObservedAt));
   const extra={...frames};
   if(gold){
    await Promise.all(['1m','5m'].map(async tf=>{
     if(frames[tf][0].time>oldest)extra[tf]=await backfill(tf,frames[tf],Math.min(3500,180+Math.ceil((now-oldest)/seconds[tf])),history);
    }));
   }else if(symbol==='BTCUSDT'&&frames['5m'][0].time>oldest)extra['5m']=await extendBtcHistory('5m',frames['5m'],history);
   data.liveReviews=liveBook(data.report.signals,data.liveReviews,extra,now,sharedOptions);
   data.reviewRetryAt=now+300;
  }
 }else data.reviewRetryAt=prior.reviewRetryAt;
 return data;
}

export const sharedOptions={
 oneDirection:true,
 goldFlexibleRoutes: true, btcFlexibleRoutes: true, limitEntryOffsetPolicy:true,
 expand:true,trendGuard:true,goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,
 goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,nonGoldProtection:true,
 goldAdaptiveDirection:true,wibSessionPolicy:true
};
// Filled exposure wins over resting limits across books. Never use a
// simulation to close an active LIVE signal or rewrite a settled outcome.
export function resolveBookDirections(report,replay,frames,at){
 const active=r=>r.signals.filter(s=>!s.directionHeld && s.status==='active');
 const sync=(book,rivals)=>{
   if(!rivals.length)return;
   const rows=reconcileDirection(book.signals,()=>({aligned:0}),at,
     s=>closedQuote(s,frames,at),rivals);
   book.signals=rows;
   book.metrics=summarizeGoldenSignals(rows,book.mode);
   book.daily=goldenDailyReport(rows,at,summarizeGoldenSignals,book.mode,GOLDEN_FRAMES,book.coverage);
 };
 if(!report.signals.some(s=>s.status==='active'))sync(report,active(replay));
 sync(replay,report.signals.filter(s=>!s.directionHeld && ['active','pending'].includes(s.status)));
}
export function calculate(symbol,prior,historyBars,snapshot,dxy,asOf,{useDecember=true}={}){
 const gold=symbol==='XAUUSD',market=byId[symbol],source=gold?'biquote MT5':'Binance Spot';
 const frames={},bars={},frameAvailability={};
 for(const tf of gold?[...GOLDEN_FRAMES,'1m']:GOLDEN_FRAMES){
   const rows=historyBars[tf]?.slice(-candleLimit(market)),last=rows?.at(-1);
   if(!last)throw Error('Missing '+tf);
   const end=last.end??last.time+seconds[tf];
   const stale=end<asOf-seconds[tf]*1.5-90;
   if(stale && ['1m','5m','15m','30m','1h'].includes(tf))throw Error('Stale '+tf);
   bars[tf]=rows;
   frames[tf]={bars:rows,source,checkedAt:asOf,nextCheckAt:Math.min(end+2,asOf+seconds[tf]),error:stale?'Candle belum diperbarui.':undefined};
   frameAvailability[tf]={available:!stale,checkedAt:asOf,reason:frames[tf].error??null};
 }
 const costs=initialGoldenCosts(market,bars['5m'].at(-1).close);
 const trend=gold?measureDollarTrend(dxy,asOf):null;
 const observations=[...(prior?.observations??[]),snapshot].filter(Boolean).slice(-8);
 const dollarObservations=gold?[...(prior?.dollarObservations??[]),trend].slice(-8):[];
 const macroAt=(at,instrument)=>{
   const context=buildMacroContext(observations.findLast(x=>x.observedAt<=at)??null,at,instrument);
   return gold?applyDollarTrend(context,dollarObservations.findLast(x=>x.observedAt<=at),at):context;
 };
 const context=macroAt(asOf,market);
 const newsSchedule=/USD/i.test(symbol)?rememberGoldenNews(prior?.newsSchedule??[],context.entryBlackouts??[],asOf):[];
 const forexTargetProfile=defaultForexTargetProfile(market);
 const compactFrom=prior?.compactFrom??asOf;
 const qualityFrom=prior?.qualityFrom??asOf;
 const selectiveFrom=prior?.selectiveFrom??asOf;
 const xauV6AFrom=prior?.xauV6AFrom??asOf;
 const crypto71From=prior?.crypto71From??asOf;
 const options={...(gold?{}:{crypto71From}),selectiveFrom,...(gold?{}:{compactFrom,qualityFrom}),...sharedOptions,forexTargetProfile,newsSchedule,...(gold?{goldIntraday28:true,xauV6AFrom}:{})};
 const input={market,frames:bars,asOf,costs,frameAvailability,options};
 const cutoff=midnight(detailStart(asOf));
 const keep=s=>inSeason(s)&&keepDetail(s,cutoff);
 const btc=symbol==='BTCUSDT';
 const updateBook=(book,signals)=>({...book,signals,metrics:summarizeGoldenSignals(signals,book.mode),
    daily:goldenDailyReport(signals,asOf,summarizeGoldenSignals,book.mode,GOLDEN_FRAMES,book.coverage)});
 if(btc&&prior?.report&&prior?.replayReport&&!legacyOpen(prior.report)&&!legacyOpen(prior.replayReport)){
   const windows=goldNewsWindows(newsSchedule,asOf);
   const signals=stepBTC(prior.report.signals.filter(keep),bars['1h'],bars['5m'],asOf,windows,
     context.fresh&&context.allowNewSignals&&!context.blocked);
   const coverage=Object.fromEntries(Object.entries(bars).map(([tf,series])=>[tf,{
     ...prior.report.coverage?.[tf],lastClosedAt:series.findLast(b=>b.closed)?.end,
     status:frameAvailability[tf].available?'ready':'stale'}]));
   const report=updateBook({...prior.report,version:btcVersion,evaluatedAt:asOf,coverage,
     candidates:[],rejections:[],newsWatch:null,warnings:['BTC V2.1 • Impuls H1, proteksi M5.'],fundamental:context,
     methods:['btc-h1-trail'],diagnostics:{},config:{btcH1Trail:true}},signals);
   const replayReport=updateBook({...prior.replayReport,candidates:[],rejections:[]},prior.replayReport.signals.filter(keep));
   return {...prior,btcTrailSince:prior.btcTrailSince??asOf,btcMemo:undefined,market,source,frames,report,
     replayReport,snapshot,observations,dollarObservations,context,newsSchedule,forexTargetProfile,
     costKey:JSON.stringify(costs),updatedAt:asOf};
 }
 const priorRows=prior?.report&&prior?.replayReport?combinedRows({...prior,signals:prior.report.signals}).map(s=>({...s,pips:goldenRealizedAmount(s,market)?.value})):[];
 const strict=belowTarget(priorRows,asOf);
 const report=evaluateGoldenSignals({...input,mode:'live',options:{...options,selectiveFrom:strict?selectiveFrom:Infinity},macroAt,previousSignals:(prior?.report.signals??[]).filter(keep)});
 const upgrade=gold && prior?.replayReport && !compatibleCheckpoint(symbol,prior.replayReport.version);
 // Resume Gold from midnight WIB on rollback, retaining earlier orders.
 const boundary=goldRollback;
 const rollback=upgrade&&prior.replayReport.version==='4.6.64'&&asOf>=boundary;
 const checkpoint=rollback?{evaluatedAt:boundary-1,signals:prior.replayReport.signals.filter(s=>s.createdAt<boundary)}:
   gold&&!upgrade?prior?.replayReport:null;
 const sim={...input,mode:'technical-replay',asOf:Math.floor(asOf),options:{...options,replayFrom:checkpoint?.evaluatedAt},
   previousSignals:(checkpoint?.signals??[]).filter(keep)};
 const pairHistory=Object.hasOwn(pairRules,symbol);
 const book=useDecember&&asOf>=decemberBooks[symbol]?.at?decemberBooks[symbol]:null;
 const revision=book?(symbol==='XRPUSDT'?3:2):1;
 const refreshPair=pairHistory&&prior?.pairHistoryRevision!==revision;
 const historical=book?.signals.filter(s=>!['pending','active'].includes(s.status)&&keep(s))??[];
 const pendingIds=new Set(book?.signals.filter(s=>['pending','active'].includes(s.status)).map(s=>s.id));
 if(pairHistory)sim.options.pairRulesFrom=firstTime;
 const rebuild=gold&&(rollback||!checkpoint||asOf-checkpoint.evaluatedAt>=7200);
 if(!gold){
   sim.frames={...bars};
   for(const [tf,n] of Object.entries(btcDepth))sim.frames[tf]=historyBars[tf].slice(-n);
   sim.options.btcHistory=true;
   sim.options.btcGuardRevision=btcGuardRevision;
   sim.options.compactFrom=0;sim.options.qualityFrom=0;
 }
 const rebuilt=rebuild?replayGoldWindows({...sim,frames:historyBars}):null;
 const key=gold?null:btcReplayKey(sim);
 let replayReport=rebuilt?.report??(refreshPair?null:restoreBtcReplay(prior,key,sim));
 if(!refreshPair&&!replayReport&&!gold&&compatibleCheckpoint(symbol,prior?.replayReport?.version)&&prior?.btcMemo&&canResumeBtc(prior,asOf)){
   // Resume at the last observed M5 close, including delayed bars after an outage.
   const cursor=prior.replayReport.coverage['5m'].lastClosedAt;
   if(sim.frames['5m'].some(b=>b.closed&&b.end===cursor)){
     sim.options.replayFrom=cursor;
     sim.previousSignals=(prior.btcMemo?.signals??prior.replayReport.signals).filter(keep);
   }
 }
 if(refreshPair&&book){
   sim.options.replayFrom=Math.floor(book.at);
   sim.previousSignals=structuredClone(book.signals.filter(s=>keep(s)&&
     (!pendingIds.has(s.id)||s.expiresAt>=sim.frames['5m'][0].time)));
 }
 replayReport??=evaluateGoldenSignals(sim);
 // Only supersede old SIM decisions with a closed source candle and full indicator warmup.
 const covered=new Map();
 if(refreshPair&&!book&&prior?.replayReport){
   for(const tf of ['5m','15m','30m','1h','4h']){
     if(replayReport.coverage[tf]?.status!=='ready')throw Error('Riwayat belum siap '+symbol+' '+tf);
     const closed=sim.frames[tf].filter(b=>b.closed&&b.end<=sim.asOf);
     covered.set(tf,new Set(closed.slice(replayReport.limits.minWarmup-1).map(b=>b.end)));
   }
 }
 for(const book of [report,replayReport]){
   if(book.signals.some(s=>!keep(s))){
    book.signals=book.signals.filter(keep);
    book.metrics=summarizeGoldenSignals(book.signals,book.mode);
    book.daily=goldenDailyReport(book.signals,book.evaluatedAt,summarizeGoldenSignals,book.mode,GOLDEN_FRAMES,book.coverage);
   }
 }
 let btcReview=prior?.btcReview;
 if(symbol==='BTCUSDT'&&(prior?.btcGuardRevision!==btcGuardRevision||btcReview?.version!==goldenStrategyVersion(symbol)||Math.floor(asOf/900)>Math.floor(btcReview.asOf/900))){
   const comparison=replayReport;
   btcReview={version:comparison.version,asOf:comparison.evaluatedAt,daily:comparison.daily,metrics:comparison.metrics,coverage:comparison.coverage};
 }
 const raw=key?{signals:replayReport.signals,metrics:replayReport.metrics,daily:replayReport.daily}:null;
 if(gold || market.category==='Crypto'){
   const at=replayReport.evaluatedAt;
   resolveBookDirections(report,replayReport,frames,at);
 }
 // Preserve settled BTC observations when a rolling OHLC window loses its warmup.
 if(!gold&&prior?.replayReport&&(refreshPair||prior?.btcGuardRevision===btcGuardRevision)){
   // Rebuild the covered window after an engine upgrade. Never replace LIVE entries.
   const first=sim.frames['5m'].find(b=>b.closed)?.time;
   const ready=Number.isFinite(first)&&['5m','15m','30m','1h'].every(tf=>replayReport.coverage[tf]?.status==='ready');
   const rebuildFrom=ready?Math.max(first+400*300,asOf-5*86400):Infinity;
   const settled=new Map(prior.replayReport.signals.filter(s=>keep(s)&&
     (book?s.createdAt>book.at||pendingIds.has(s.id):refreshPair?!covered.get(s.timeframe)?.has(s.sourceClosedAt):compatibleCheckpoint(symbol,s.version)||s.createdAt<rebuildFrom)&&['tp','sl','cut'].includes(s.status)&&Number.isFinite(s.r)).map(s=>[s.id,s]));
   // Only replace SIM results when this replay positively re-evaluated the setup.
   // Absence from the rolling window alone is never a reason to drop history.
   if(symbol==='BTCUSDT'){
     const current=new Set(replayReport.signals.map(s=>s.id));
     for(const id of replayReport.rejectedBtcEntries??[]){
       const old=settled.get(id);
       if(old?.mode==='technical-replay'&&old.timeframe==='15m'&&old.version===replayReport.version&&
          !current.has(id)&&sim.frames['5m'].some(b=>b.closed&&b.end===old.sourceClosedAt))
         settled.delete(id);
     }
   }
   const merged=replayReport.signals.map(s=>{
     const priorRow=settled.get(s.id);
     settled.delete(s.id);
     if(symbol==='BTCUSDT'&&priorRow?.mode==='technical-replay'&&s.mode==='technical-replay'&&
        s.btcGuardExit&&s.version===priorRow.version&&s.entry===priorRow.entry&&s.side===priorRow.side&&
        s.fillObservedAt===priorRow.fillObservedAt&&s.resolvedAt<priorRow.resolvedAt)return s;
     return priorRow&&JSON.stringify(priorRow)!==JSON.stringify(s)?priorRow:s;
   });
   if(settled.size||merged.some((s,i)=>s!==replayReport.signals[i])){
     replayReport.signals=[...merged,...settled.values()].sort((a,b)=>a.createdAt-b.createdAt);
     replayReport.metrics=summarizeGoldenSignals(replayReport.signals,replayReport.mode);
     replayReport.daily=goldenDailyReport(replayReport.signals,replayReport.evaluatedAt,summarizeGoldenSignals,replayReport.mode,GOLDEN_FRAMES,replayReport.coverage);
   }
 }
 // Pin only the completed diagnostic window, never the current totals or LIVE orders.
 if(book&&historical.length){
   const ids=new Set(historical.map(s=>s.id));
   const later=replayReport.signals.filter(s=>!ids.has(s.id)&&(s.createdAt>book.at||pendingIds.has(s.id)));
   replayReport={...replayReport,signals:[...structuredClone(historical),...later].sort((a,b)=>a.createdAt-b.createdAt)};
   replayReport.metrics=summarizeGoldenSignals(replayReport.signals,replayReport.mode);
   replayReport.daily=goldenDailyReport(replayReport.signals,replayReport.evaluatedAt,summarizeGoldenSignals,replayReport.mode,GOLDEN_FRAMES,replayReport.coverage);
 }
 // Drain legacy positions without opening new legacy signals or rewriting settled history.
 if(btc){
   for(const [current,previous] of [[report,prior?.report],[replayReport,prior?.replayReport]]){
     const latest=new Map(current.signals.map(s=>[s.id,s]));
     const rows=previous?previous.signals.filter(keep).map(s=>['active','pending'].includes(s.status)?latest.get(s.id)??s:s)
       :current.signals.filter(s=>!['active','pending'].includes(s.status));
     Object.assign(current,updateBook(current,rows),{candidates:[]});
   }
 }
 const archive=upgrade?{version:prior.replayReport.version,asOf:prior.replayReport.evaluatedAt,signals:prior.replayReport.signals}:prior?.previousGoldSim;
 // Preserve historical books separately from active strategy and its metrics.
 const replaySession=gold&&rebuilt?{asOf:replayReport.evaluatedAt,steps:rebuilt.steps,partial:(!checkpoint||prior?.replaySession?.partial===true)&&
   (historyBars['5m'][0]?.time>asOf-7*86400||historyBars['1m'][0]?.time>asOf-7*86400)}:prior?.replaySession;
 const history=gold?{...(replaySession?{replaySession}:{}),goldSimArchives:retainGoldSimArchives(prior,replayReport,asOf,cutoff).map(b=>({...b,signals:b.signals.filter(keep)})),
   goldRecoveryBooks:recoveredGoldBooks.filter(b=>b.asOf<=asOf&&b.asOf>=cutoff).map(b=>({...b,signals:b.signals.filter(keep)}))}:{};
 const memo=raw?{btcMemo:{key,...(raw.signals.length!==replayReport.signals.length||raw.signals.some((s,i)=>s!==replayReport.signals[i])?raw:{})}}:{};
 return {...(gold?{xauV6AFrom}:{crypto71From}),...(pairHistory?{pairHistoryRevision:revision}:{}),selectiveFrom,...(!gold?{btcGuardRevision}:{goldGuardRevision}),liveReviews:liveBook(report.signals,prior?.liveReviews,historyBars,asOf,sharedOptions),compactFrom,qualityFrom,...(btcReview?{btcReview}:{}),...memo,...history,...(archive?{previousGoldSim:{...archive,signals:archive.signals.filter(s=>!Number.isFinite(s.createdAt)||inSeason(s)).filter(s=>(s.resolvedAt??s.createdAt??archive.asOf)>=cutoff)}}:{}),market,source,key:symbol+':'+source,frames,report,replayReport,snapshot,observations,dollarObservations,context,
   newsSchedule,forexTargetProfile,costKey:JSON.stringify(costs),updatedAt:asOf,ledgerStartedAt:prior?.ledgerStartedAt??asOf};
}
