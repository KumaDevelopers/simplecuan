import decemberReplay from './premium-dec-replay.json' with {type:'json'};
// One bounded pair at a time, independently of the LIVE scan. All decisions use
// candles closed at the historical decision timestamp; never publish SIM as LIVE.
import {symbols,periods,propose,advance,hourlyReplay,confirmHourly} from './premium.mjs';
import {aggregateBars} from '../lib/instruments.mjs';
import {day,forexWeekday} from '../lib/market-policy.mjs';
import {detailStart,midnight} from '../lib/market-history.mjs';
export const premiumHistoryStart=midnight('2026-12-11');
export function replayCandidates(id,raw,start,end){
 const closed=bars=>bars.filter(b=>b.closed&&b.end<=end).sort((a,b)=>a.time-b.time);
 const m=closed(raw['15m']),d=closed(raw['1d']);
 const all={'15m':m,'30m':aggregateBars(m,'30m'),'1h':aggregateBars(m,'1h'),'4h':closed(raw['4h']),'1d':d,'1w':aggregateBars(d,'1w')};
 const inputs=Object.fromEntries(periods.map(tf=>[tf,all[tf].filter(b=>b.closed)]));
 const hours=closed(raw['1h']??[]);
 const firstM15=inputs['1h'][15]?.end??end;
 const candidates=hourlyReplay(id,hours,inputs['4h'],d,inputs['1w'],start,Math.min(firstM15,end));
 for(const b of m){
  if(b.end<start||b.end>=end)continue;
  const frames=Object.fromEntries(periods.map(tf=>[tf,inputs[tf].filter(x=>x.end<=b.end).slice(-16)]));
  const s=propose(id,frames,b.end);
  if(s)candidates.push(advance({...s,mode:'technical-replay',executionTimeframe:'15m'},m.filter(x=>x.end>=s.validFrom)));
 }
 const issued=new Set(candidates.map(s=>s.createdAt));
 for(const h of hourlyReplay(id,inputs['1h'],inputs['4h'],d,inputs['1w'],Math.max(firstM15,start),end)){
   if(!issued.has(h.createdAt)&&confirmHourly(h,m))candidates.push(h);
 }
 return {candidates,hourly:hours.length>0,first:Math.min(hours[0]?.time??Infinity,m[0]?.time??Infinity),last:m.at(-1)?.end,frames:Object.fromEntries(periods.map(tf=>[tf,inputs[tf].length]))};
}
// Apply the same daily cap / pair cooldown / overlap policies chronologically.
// A realized outcome is used only to know if the earlier position was still open.
export function selectReplay(candidates,live=[]){
 const slots=new Map();
 const selected=[],seen=new Set(live.map(s=>s.id)),counts=new Map(),last=new Map();
 for(const s of live){const slot=Math.floor(s.createdAt/900)*900;slots.set(slot,(slots.get(slot)??0)+1);const d=s.market+day(s.createdAt);counts.set(d,(counts.get(d)??0)+1)}
 for(const s of candidates.sort((a,b)=>a.createdAt-b.createdAt||b.score-a.score||a.market.localeCompare(b.market))){
  if(!forexWeekday(s.createdAt))continue;
  const d=s.market+day(s.createdAt),prior=last.get(s.market);
  if(live.some(x=>x.market===s.market&&Math.abs(x.createdAt-s.createdAt)<14400))continue;
  if((slots.get(s.createdAt)??0)>=3||seen.has(s.id)||(counts.get(d)??0)>=3||prior&&(s.createdAt-prior.createdAt<14400||!prior.resolvedAt||prior.resolvedAt>s.createdAt))continue;
  slots.set(s.createdAt,(slots.get(s.createdAt)??0)+1);selected.push(s);seen.add(s.id);last.set(s.market,s);counts.set(d,(counts.get(d)??0)+1);
 }
 return selected;
}
export async function resumePremiumHistory(fx,now,history){
 const prev=fx.backfill?.version==='4.6.52'?fx.backfill:null;
 if(prev?.done){
  const retry=Object.values(prev.pairs).some(p=>!p.ok&&now-p.at>=6*3600);
  if(!retry)return fx;
  return {...fx,backfill:{...prev,done:false,pairs:Object.fromEntries(Object.entries(prev.pairs).map(([id,p])=>[id,p.ok?p:{...p,attempts:0}]))}};
 }
 const plan=prev??{version:'4.6.52',start:Math.max(premiumHistoryStart,midnight(detailStart(now))),end:now,pairs:{}};
 // No historical backfill before the product inception date.
 if(plan.end<=plan.start)return fx;
 const id=symbols.find(id=>!plan.pairs[id]?.ok&&(plan.pairs[id]?.attempts??0)<3&&now-(plan.pairs[id]?.at??0)>=120);
 const pairs={...plan.pairs};
 if(id){
  const attempts=(pairs[id]?.attempts??0)+1;
  try{
   const from=pairs[id]?.cursor??plan.start;
   const until=Math.min(plan.end,from+9*86400);
   const [m,h,d]=await Promise.all([history(id,'15m',1000,until),history(id,'4h',120,until),history(id,'1d',180,until)]);
   const hours=m[0]?.time>from-16*3600?await Promise.resolve().then(()=>history(id,'1h',300,until)).catch(()=>[]):[];
   const result=replayCandidates(id,{'1h':hours,'15m':m,'4h':h,'1d':d},from,until);
   if(result.frames['1w']<16||result.frames['15m']<64||result.frames['4h']<16)throw Error('Candle pemanasan kurang');
   const prior=pairs[id];
   const complete=until===plan.end;
   // Carry open limits and positions across page boundaries, using only closed bars.
   const nextBars=m.filter(b=>b.closed&&b.end<=until).sort((a,b)=>a.time-b.time);
   const previous=(prior?.candidates??[]).map(s=>s.resolvedAt?s:advance(s,s.timeframe==='1h'?aggregateBars(nextBars,'1h'):nextBars));
   pairs[id]={ok:complete,attempts:complete?attempts:0,at:complete?now:0,cursor:until,...result,
     candidates:[...previous,...result.candidates],
     first:prior?.first??result.first,partial:!!prior?.partial||result.first>from-16*3600||result.last<until-3*86400};
  }catch(e){pairs[id]={...pairs[id],ok:false,attempts,at:now,error:'Histori/pemanasan belum tersedia'};}
 }
 const done=symbols.every(id=>pairs[id]?.ok||(pairs[id]?.attempts??0)>=3);
 const backfill={...plan,pairs,done};
 if(!done)return {...fx,backfill};
 // Include the complete frozen SIM period only when the rolling feed lost its warmup.
 const archiveEnd=midnight('2026-12-19');
 if(plan.end>=archiveEnd&&plan.start<=premiumHistoryStart){
  for(const [id,p] of Object.entries(pairs)){
   if(p.ok&&!p.partial)continue;
   p.archived=true;
   p.candidates=[...decemberReplay.filter(s=>s.market===id&&s.mode==='technical-replay'&&s.resolvedAt<=archiveEnd),
     ...(p.candidates??[]).filter(s=>s.createdAt>=archiveEnd)];
  }
 }
 const retained=fx.rows.filter(s=>s.mode!=='technical-replay'||!pairs[s.market]?.ok||!pairs[s.market]?.candidates?.length||pairs[s.market].partial||s.createdAt<plan.start||s.createdAt>=plan.end);
 const rows=[...retained,...selectReplay(Object.values(pairs).flatMap(p=>p.candidates??[]),retained)];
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
