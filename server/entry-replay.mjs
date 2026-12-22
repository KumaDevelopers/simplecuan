import {evaluateGoldenSignals,defaultForexTargetProfile,candleLimit} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import {sharedOptions} from './golden-shared.mjs';
import {from4664} from '../lib/risk-4664.mjs';
export const midnight22=1797872400;
export function runEntries(id,history,until,old=false,step=60){
 const market=byId[id],gold=id==='XAUUSD',start=midnight22-(gold?0:86400),cap=candleLimit(market);
 let signals=[];
 const frames={},cursor={};
 for(const tf of Object.keys(history)){frames[tf]=[];cursor[tf]=0}
 for(let clock=start;clock+5<=until;clock+=step){
  const asOf=clock+5;
  for(const [tf,all] of Object.entries(history)){
   while(cursor[tf]<all.length&&all[cursor[tf]].end<=clock){
    const b=all[cursor[tf]++];if(b.closed)frames[tf].push(b);
   }
   if(frames[tf].length>cap)frames[tf]=frames[tf].slice(-cap);
  }
  if(!frames['5m'].length)continue;
  // Calendar window recorded by the Dec 22 diagnostic. No historical directional macro snapshots.
  const blocked=asOf>=1797943500&&asOf<=1797946500;
  const macroAt=at=>({knownAt:at,available:true,fresh:true,bias:'neutral',blocked,allowNewSignals:!blocked,reason:'Historical scenario'});
  const report=evaluateGoldenSignals({market,frames,asOf,frameAvailability:gold?{'1m':{available:true,checkedAt:asOf}}:{},previousSignals:signals,mode:'live',macroAt,
   costs:initialGoldenCosts(market,frames['5m'].at(-1).close),
   options:{...sharedOptions,forexTargetProfile:defaultForexTargetProfile(market),...(gold?{goldIntraday28:true}:{qualityFrom:0,compactFrom:0}),riskFrom4664:old?from4664:Infinity}});
  signals=report.signals;
 }
 return signals.filter(s=>!s.reverseAtActivation).map(s=>({...s,pips:goldenRealizedAmount(s,market)?.value??null}));
}
