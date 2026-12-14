import {evaluateGoldenSignals} from './golden-engine.mjs';

// 07:00 WIB = 00:00 UTC. A 3h chunk fits 180 closed execution minutes.
// The archive is input only. Each evaluation retains the normal strategy cap.
export const goldHistoryDepth={'1m':1000,'5m':420,'15m':264,'30m':222,'1h':204,'4h':186};
export function sessionReplay(input, evaluate=evaluateGoldenSignals){
 if(input.mode!=="technical-replay"||(input.market?.id??input.market)!=="XAUUSD")throw Error("Session replay requires XAUUSD SIM");
 const {asOf,frames,options={},previousSignals=[]}=input;
 const start=Math.floor(asOf/86400)*86400;
 let cursor=options.replayFrom,signals=previousSignals;
 const steps=[];
 const atTime=t=>Object.fromEntries(Object.entries(frames).map(([tf,rows])=>[tf,
   rows.filter(b=>b.closed===true&&b.end<=t).slice(-180)]));
 const first=Math.max(start,Number.isFinite(cursor)?cursor:start);
 for(let at=first+10800;at<asOf;at+=10800){
  const window=atTime(at);
  if((window["5m"]?.length??0)<55||window['5m'].at(-1).end<at-300)continue;
  const part=evaluate({...input,frames:window,asOf:at,previousSignals:signals,
   options:{...options,replayFrom:cursor}});
  cursor=part.evaluatedAt;
  signals=part.signals;
  steps.push(cursor);
 }
 const report=evaluate({...input,frames:atTime(asOf),previousSignals:signals,
   options:{...options,replayFrom:cursor}});
 return {report,steps};
}
