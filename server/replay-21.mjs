import {eligible21} from '../lib/day21.mjs';
import {afterExit4664} from '../lib/risk-4664.mjs';
import {history,sharedOptions} from './golden-shared.mjs';
import {replayGoldWindows} from './gold-replay.mjs';
import {byId,frames as seconds} from '../lib/instruments.mjs';
import {evaluateGoldenSignals,GOLDEN_FRAMES,defaultForexTargetProfile} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {done,open} from '../lib/market-policy.mjs';
export const start=Date.parse('2026-12-21T00:00:00+07:00')/1000,end=start+86400;
export async function loadDay(symbol,load=history){
 const gold=symbol==='XAUUSD';
 if(!gold&&symbol!=='BTCUSDT')throw Error('Pair');
 const frames={};
 await Promise.all((gold?[...GOLDEN_FRAMES,'1m']:GOLDEN_FRAMES).map(async tf=>{
  const step=seconds[tf],target=gold?180+Math.ceil(86400/step):({'5m':2200,'15m':800}[tf]??400);
  const map=new Map();
  let before=end;
  for(let i=0;i<5&&map.size<target;i++){
   const page=await load(symbol,tf,Math.min(1000,Math.max(10,target-map.size+1)),before);
   const prior=before;
   for(const b of page)if(b.closed&&b.time<prior&&b.end<=end&&b.end>b.time&&
     [b.open,b.high,b.low,b.close].every(x=>Number.isFinite(x)&&x>0)){
    map.set(b.time,b);before=Math.min(before,b.time);
   }
   if(prior===before)break;
  }
  const bars=[...map.values()].sort((a,b)=>a.time-b.time).slice(-target);
  if(!bars.length||(['5m','15m','30m','1h','4h'].includes(tf)&&bars.filter(b=>b.end<=start).length<55))throw Error('Warmup '+tf);
  if(['1m','5m','15m','30m','1h'].includes(tf)){
   // Monday session starts after the weekend for XAU. Require the full core session.
   const first=gold?start+7*3600:start;
   for(let t=first;t<end;t+=step)if(map.get(t)?.end!==t+step)throw Error('Gap '+tf);
  }
  frames[tf]=bars;
 }));
 return frames;
}
export function replayDay(symbol,frames){
 const market=byId[symbol],gold=symbol==='XAUUSD';
 const input={market,frames,mode:'technical-replay',asOf:end,
  costs:initialGoldenCosts(market,frames['5m'].at(-1).close),
  options:{...sharedOptions,forexTargetProfile:defaultForexTargetProfile(market),
    replayFrom:start-1,riskFrom4664:start,...(gold?{goldIntraday28:true}:{btcHistory:true,qualityFrom:0,compactFrom:0})}};
 const report=gold?replayGoldWindows(input).report:evaluateGoldenSignals(input);
 const cohort=report.signals.filter(s=>s.createdAt>=start&&s.createdAt<end);
 if(cohort.some(s=>s.version!=='4.6.64'))throw Error('Version');
 const bars=new Map(frames['5m'].map(b=>[b.time,b]));
 const rows=cohort.filter(s=>eligible21(s)&&!s.reverseAtActivation).map(s=>{
  const pips=done(s)?goldenRealizedAmount(s,market)?.value:null;
  if(done(s)&&(!Number.isFinite(pips)||!Number.isFinite(s.r)||!Number.isFinite(s.resolvedAt)))throw Error('Exit');
  return {...s,engine:'Golden',pips,adjusted21:true,afterTP:afterExit4664(s,bars,end)};
 });
 return {symbol,rows,orders:cohort.length,unfinished:cohort.filter(s=>open(s)||s.resolvedAt>=end||s.status==='unresolved').length};
}
const cache=new Map();
export function replay21(symbol){
 if(!cache.has(symbol))cache.set(symbol,loadDay(symbol).then(data=>replayDay(symbol,data)).catch(err=>{cache.delete(symbol);throw err}));
 return cache.get(symbol);
}
