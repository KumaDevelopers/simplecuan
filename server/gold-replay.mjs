import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';

// A 2h step leaves 60 minutes of M1 context inside the normal 180-bar cap.
// Stay inside the observed range and never manufacture minutes from M5 wicks.
export function replayGoldWindows(input,evaluate=evaluateGoldenSignals){
 const {frames,asOf,options}=input;
 const five=frames['5m'].filter(b=>b.closed && b.end<=asOf);
 const first=Math.max(asOf-7*86400,options.replayFrom??five[54]?.end??asOf);
 let cursor=options.replayFrom, previousSignals=input.previousSignals??[], report;
 const steps=[];
 for(let t=(Math.floor(first/7200)+1)*7200;;t+=7200){
   const at=Math.min(t,asOf);
   const window=Object.fromEntries(Object.entries(frames).map(([key,rows])=>[key,
      rows.filter(b=>b.closed && b.end<=at).slice(-180)]));
   if(at<asOf && (window['5m'].length<55||window['5m'].at(-1).end<at-300))continue;
   // M5/M15 stop at midnight WIB. A stale M1 tail from yesterday must not mask
   // this session’s observed M5 bars when the new M1 feed has not started.
   if(window["1m"] && at%86400<17*3600 && !previousSignals.some(s=>s.executionTimeframe==="1m" && ["active","pending"].includes(s.status)))
     window["1m"]=window["1m"].filter(b=>b.time>=Math.floor(at/86400)*86400);
   report=evaluate({...input,frames:window,asOf:at,previousSignals,options:{...options,replayFrom:cursor}});
   steps.push(at);
   if(at===asOf)break;
   previousSignals=report.signals;
   cursor=report.evaluatedAt;
 }
 return {report,steps};
}

export async function backfill(tf,rows,target,load){
 const map=new Map(rows.map(b=>[b.time,b]));
 let before=rows.length?Math.min(...map.keys()):null;
 const started=Date.now();
 // Page size stays within the feed cap. Bound work inside the shared scan lease;
 // if the provider is slow or incomplete, retain the observed rows only.
 for(let i=0;i<12 && Number.isFinite(before) && before>0 && map.size<target && Date.now()-started<18000;i++){
   const page=await load('XAUUSD',tf,Math.min(1000,Math.max(10,target-map.size)),before).catch(()=>[]);
   const next=page.filter(b=>b.closed&&Number.isFinite(b.time)&&Number.isFinite(b.end)&&b.time<before&&b.end<=before).sort((a,b)=>a.time-b.time);
   if(!next.length)break;
   for(const b of next)map.set(b.time,b);
   before=next[0].time;
 }
 return [...map.values()].sort((a,b)=>a.time-b.time).slice(-target);
}
