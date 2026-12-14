import { frames as duration, validBar } from './instruments.mjs';
import { goldenWibDay, goldenDailyReport } from './golden-daily.mjs';
import { GOLDEN_FRAMES, summarizeGoldenSignals } from './golden-engine.mjs';
import { sessionReplay } from './golden-session-replay.mjs';

const finished = s => ['tp','sl','cut','expired','cancelled','unresolved'].includes(s.status);
export function rebuildGoldDay(raw,source,costs,now) {
  const at=raw?.asOf;
  if(raw?.format!=='gold-session-1'||raw.market!=='XAUUSD'||raw.source!==source||
     !Number.isSafeInteger(at)||at>now||at<now-90*86400||!costs||
     !['spread','commission','slippage'].every(k=>Number.isFinite(costs[k])&&costs[k]>=0&&raw.costs?.[k]===costs[k]))
    throw Error('Periksa arsip candle Gold, sumber, waktu dan asumsi biaya.');
  const start=Math.floor(at/86400)*86400;
  const day=goldenWibDay(start);
  if(day===goldenWibDay(now)||at<start+17*3600)throw Error('Pilih sesi Gold yang sudah melewati tengah malam WIB.');
  const frames={};
  for(const tf of [...GOLDEN_FRAMES,'1m']){
    const bars=raw.frames?.[tf];
    if(!Array.isArray(bars)||!bars.length||bars.length>2500)throw Error('Data candle tidak lengkap.');
    frames[tf]=bars.map((b,i)=>{
      if(!b||!validBar(b)||b.low<=0||b.closed!==true||b.end!==b.time+duration[tf]||b.end>at||
          (i&&b.time<=bars[i-1].time))throw Error('Candle tidak valid pada '+tf);
      const {time,end,open,high,low,close,volume}=b;
      return {time,end,open,high,low,close,volume:Number.isFinite(volume)?volume:null,closed:true};
    });
  }
  if(frames['5m'].filter(b=>b.end<=start).length<55||frames['5m'].at(-1).end<start+17*3600||
    !frames['1m'].some(b=>b.time>=start&&b.end<=start+17*3600))throw Error('Cakupan M5 atau M1 tidak cukup untuk memulihkan sesi.');
  if(!Array.isArray(raw.newsSchedule)||raw.newsSchedule.length>500)throw Error('Kalender arsip tidak valid.');
  const options={forexTargetProfile:'extended',newsSchedule:raw.newsSchedule,goldFlexibleRoutes:true,
    limitEntryOffsetPolicy:true,goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,
    goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,nonGoldProtection:true,
    goldAdaptiveDirection:true,wibSessionPolicy:true,expand:true,trendGuard:true};
  const {report,steps}=sessionReplay({market:'XAUUSD',frames,costs,asOf:at,mode:'technical-replay',options});
  const signals=report.signals.filter(s=>finished(s)&&goldenWibDay(s.resolvedAt)===day);
  if(!signals.length)throw Error('Tidak ada hasil SIM pada sesi ini.');
  return {day,signals,steps,asOf:at};
}

// Historical display only. Do not seed execution, reconcile against LIVE,
// or merge two different simulations of the same outcome day.
export function withGoldDay(report,archive){
  if(!archive||!report||report.evaluatedAt<archive.asOf)return report;
  const retained=report.signals.filter(s=>!finished(s)||goldenWibDay(s.resolvedAt)!==archive.day);
  const ids=new Set(retained.map(s=>s.id));
  const signals=[...retained,...archive.signals.filter(s=>!ids.has(s.id))].sort((a,b)=>a.createdAt-b.createdAt);
  const mode='technical-replay';
  return {...report,signals,metrics:summarizeGoldenSignals(signals,mode),
    daily:goldenDailyReport(signals,report.evaluatedAt,summarizeGoldenSignals,mode,GOLDEN_FRAMES,report.coverage)};
}
