// One bounded pair at a time, independently of the LIVE scan. All decisions use
// candles closed at the historical decision timestamp; never publish SIM as LIVE.
import {symbols,periods,propose,advance} from './premium.mjs';
import {aggregateBars} from '../lib/instruments.mjs';
import {day} from '../lib/market-policy.mjs';
import {midnight} from '../lib/market-history.mjs';
export const premiumHistoryStart=midnight('2026-12-11');
export function replayCandidates(id,raw,start,end){
 const closed=bars=>bars.filter(b=>b.closed&&b.end<=end).sort((a,b)=>a.time-b.time);
 const m=closed(raw['15m']),d=closed(raw['1d']);
 const all={'15m':m,'30m':aggregateBars(m,'30m'),'1h':aggregateBars(m,'1h'),'4h':closed(raw['4h']),'1d':d,'1w':aggregateBars(d,'1w')};
 const inputs=Object.fromEntries(periods.map(tf=>[tf,all[tf].filter(b=>b.closed)]));
 const candidates=[];
 for(const b of m){
  if(b.end<start||b.end>=end)continue;
  const frames=Object.fromEntries(periods.map(tf=>[tf,inputs[tf].filter(x=>x.end<=b.end).slice(-16)]));
  const s=propose(id,frames,b.end);
  if(s)candidates.push(advance({...s,mode:'technical-replay',executionTimeframe:'15m'},m.filter(x=>x.time>=s.validFrom)));
 }
 return {candidates,first:m[0]?.time,last:m.at(-1)?.end,frames:Object.fromEntries(periods.map(tf=>[tf,inputs[tf].length]))};
}
// Apply the same daily cap / pair cooldown / overlap policies chronologically.
// A realized outcome is used only to know if the earlier position was still open.
export function selectReplay(candidates,live=[]){
 const selected=[],seen=new Set(live.map(s=>s.id)),counts=new Map(),last=new Map();
 for(const s of live){const d=day(s.createdAt);counts.set(d,(counts.get(d)??0)+1)}
 for(const s of candidates.sort((a,b)=>a.createdAt-b.createdAt||b.score-a.score||a.market.localeCompare(b.market))){
  const d=day(s.createdAt),prior=last.get(s.market);
  if(seen.has(s.id)||(counts.get(d)??0)>=3||prior&&(s.createdAt-prior.createdAt<14400||!prior.resolvedAt||prior.resolvedAt>s.createdAt))continue;
  selected.push(s);seen.add(s.id);last.set(s.market,s);counts.set(d,(counts.get(d)??0)+1);
 }
 return selected;
}
export async function resumePremiumHistory(fx,now,history){
 const prev=fx.backfill;
 if(prev?.done)return fx;
 const plan=prev??{start:Math.max(premiumHistoryStart,midnight(day(now-10*86400))),end:now,pairs:{}};
 // No historical backfill before the product inception date.
 if(plan.end<=plan.start)return fx;
 const id=symbols.find(id=>!plan.pairs[id]?.ok&&(plan.pairs[id]?.attempts??0)<3&&now-(plan.pairs[id]?.at??0)>=120);
 const pairs={...plan.pairs};
 if(id){
  const attempts=(pairs[id]?.attempts??0)+1;
  try{
   const [m,h,d]=await Promise.all([history(id,'15m',1000,plan.end),history(id,'4h',120,plan.end),history(id,'1d',180,plan.end)]);
   const result=replayCandidates(id,{'15m':m,'4h':h,'1d':d},plan.start,plan.end);
   if(result.frames['1w']<16||result.frames['15m']<64||result.frames['4h']<16)throw Error('Candle pemanasan kurang');
   pairs[id]={ok:true,attempts,at:now,...result,partial:result.first>plan.start-16*3600||result.last<plan.end-3*86400};
  }catch(e){pairs[id]={ok:false,attempts,at:now,error:'Histori/pemanasan belum tersedia'};}
 }
 const done=symbols.every(id=>pairs[id]?.ok||(pairs[id]?.attempts??0)>=3);
 const backfill={...plan,pairs,done};
 if(!done)return {...fx,backfill};
 const rows=[...fx.rows,...selectReplay(Object.values(pairs).flatMap(p=>p.candidates??[]),fx.rows)];
 // Discard temporary candidates after completion; keep small coverage diagnostics.
 for(const p of Object.values(pairs))delete p.candidates;
 return {...fx,rows,backfill};
}
export function historyProgress(backfill){
 if(!backfill)return null;
 const {start,end,done,pairs={}}=backfill;
 return {start,end,done,checked:Object.values(pairs).filter(p=>p.ok).length,total:symbols.length,
  pairs:Object.fromEntries(Object.entries(pairs).map(([id,{candidates,...info}])=>[id,info]))};
}
