import {start23,end23,revision23,windows23,on23,readPages23} from '../lib/replay23.mjs';
import {symbols} from './premium.mjs';
import {replayCandidates,selectReplay} from './premium-history.mjs';
import {history,sharedOptions} from './golden-shared.mjs';
import {byId,frames as seconds} from '../lib/instruments.mjs';
import {GOLDEN_FRAMES,evaluateGoldenSignals,defaultForexTargetProfile} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {replayGoldWindows} from './gold-replay.mjs';

async function forexPair(id,read){
  const [m,h]=await Promise.all(['15m','4h'].map(tf=>readPages23(read,id,tf,180)));
  const stamps=new Set(m.filter(b=>b.end-b.time===900).map(b=>b.time));
  let hours=[];
  // First 13:00 WIB decision needs 14 continuous H1 candles.
  for(let t=start23-3600;t<end23;t+=900)if(!stamps.has(t)){
    hours=await readPages23(read,id,'1h',80);
    const hourly=new Set(hours.filter(b=>b.end-b.time===3600).map(b=>b.time));
    for(let j=start23-3600;j<end23;j+=3600)if(!hourly.has(j))throw Error('H1 '+id);
    break;
  }
  if(h.at(-1).end<end23-14400)throw Error('H4 '+id);
  return replayCandidates(id,{'15m':m,'1h':hours,'4h':h,'1d':[]},start23,end23,windows23).candidates;
}
async function golden(id,read){
  const gold=id==='XAUUSD',market=byId[id],frames={};
  const keys=gold?[...GOLDEN_FRAMES,'1m']:GOLDEN_FRAMES;
  await Promise.all(keys.map(async tf=>{
    const n=gold?180+Math.ceil(7*86400/seconds[tf]):({'5m':2200,'15m':800}[tf]??400);
    if(tf==='1m'){
      // M1 retention can be shorter. Use actual M5 for the entire day if needed.
      const minute=await readPages23(read,id,tf,1620).catch(()=>[]);
      const seen=new Set(minute.map(b=>b.time));
      for(let t=start23+7*3600;t<end23;t+=60)if(!seen.has(t)){frames[tf]=[];return}
      frames[tf]=minute;
      return;
    }
    const bars=frames[tf]=await readPages23(read,id,tf,n);
    if(seconds[tf]<=14400&&bars.at(-1).end<end23-seconds[tf])throw Error('Akhir '+tf);
    if(tf==='5m'&&bars[0].time>end23-7*86400)throw Error('Cakupan '+tf);
  }));
  const m5=frames['5m'];
  const stamps=new Set(m5.filter(b=>b.end-b.time===300).map(b=>b.time));
  for(const w of windows23)if(!stamps.has(w.from))throw Error('M5 news '+id);
  for(let t=start23;t<end23;t+=300){
    if(gold&&t>=start23+5*3600&&t<start23+7*3600)continue;
    if(!stamps.has(t))throw Error('M5 '+id);
  }
  const sim={market,frames,asOf:end23,mode:'technical-replay',previousSignals:[],
    costs:initialGoldenCosts(market,m5.at(-1).close),
    options:{...sharedOptions,forexTargetProfile:defaultForexTargetProfile(market),replay23:true,
      ...(gold?{goldIntraday28:true}:{btcHistory:true,compactFrom:0,qualityFrom:0})}};
  // No LIVE seeds, cache, settled-result merge or combinedRows deduplication.
  const report=gold?replayGoldWindows(sim).report:evaluateGoldenSignals(sim);
  if(!report||report.coverage?.['5m']?.status!=='ready'||report.evaluatedAt<end23-300)
    throw Error('Replay '+id);
  const rows=report.signals.filter(s=>!s.reverseAtActivation&&(on23(s.createdAt)||on23(s.resolvedAt))).map(s=>({
    ...s,market:id,engine:'Golden',mode:'technical-replay',pips:goldenRealizedAmount(s,market)?.value??null
  }));
  for(const s of rows)if(['tp','sl','cut'].includes(s.status)&&
    ![s.pips,s.r,s.resolvedAt].every(Number.isFinite))throw Error('Exit '+id);
  return {ready:true,rows,execution:frames['1m']?.length?'M1/M5':'M5',bars5m:m5.length,first5m:m5[0].time,last5m:m5.at(-1).end};
}

// One market or three FX pairs per board lease. Keep unfinished work away from
// the member feed, the original ledger, the public feed and Telegram.
export async function step23(previous,now,deadline,read=history){
  if(now<end23)return null;
  const state=previous?.revision===revision23?{...previous}:{revision:revision23};
  const key=['BTCUSDT','XAUUSD','forex'].find(k=>!state[k]?.ready&&!(state[k]?.retryAt>now));
  if(!key||deadline-Date.now()<8000)return state;
  const timed=async(...args)=>{
    const ms=deadline-Date.now();
    if(ms<=0)throw Error('Timeout');
    let timer;
    try{return await Promise.race([read(...args),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Timeout')),ms);
    })])}finally{clearTimeout(timer)}
  };
  try{
    if(key!=='forex')state[key]=await golden(key,timed);
    else{
      const pairs=Object.fromEntries(Object.entries(state.forex?.pairs??{}).filter(([id])=>symbols.includes(id)));
      const pending=symbols.filter(id=>!Array.isArray(pairs[id]));
      const targets=pending.sort((a,b)=>Number(state.forex?.failed?.includes(a)??false)-Number(state.forex?.failed?.includes(b)??false)).slice(0,3);
      const results=await Promise.allSettled(targets.map(id=>forexPair(id,timed)));
      results.forEach((r,i)=>{if(r.status==='fulfilled')pairs[targets[i]]=r.value});
      const failed=targets.filter(id=>!pairs[id]);
      const checked=Object.keys(pairs).length,total=symbols.length;
      state.forex=checked===total&&total>0?
        {ready:true,checked,total,rows:selectReplay(Object.values(pairs).flat(),[])}:
        {ready:false,pairs,checked,total,...(failed.length?{failed,error:'Feed '+failed.join(', '),retryAt:now+120}:{})};
    }
  }catch(e){
    state[key]={...state[key],ready:false,retryAt:now+180,error:'Ulangi '+key};
    console.warn('Replay23',key,e.message);
  }
  return state;
}
export function member23(state){
  if(!state)return null;
  const {pairs,...progress}=state.forex??{};
  return {...state,forex:progress};
}
