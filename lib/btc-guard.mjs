import {cryptoPair} from "./crypto-units.mjs";
import {nonGoldSourceObservation,nonGoldProtectionEligible} from './golden-nongold-protection.mjs';
const lower={'15m':['5m'],'30m':['5m','15m'],'1h':['15m'],'4h':['30m','1h']};
const duration={'5m':300,'15m':900,'30m':1800,'1h':3600};
const sign=s=>s.side==='buy'?1:-1;
function snapshot(all,tf,at){
 const data=all[tf];
 if(!data?.available)return null;
 let lo=0,hi=data.bars.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(data.bars[mid].end<=at)lo=mid+1;else hi=mid}
 const i=lo-1;
 if(i<19)return null;
 const b=data.bars[i],v=data.features[i],span=duration[tf];
 if(at-b.end>=span||!v||!(v.atr>0))return null;
 for(let j=i-19;j<=i;j++){
  const k=data.bars[j];
  if(!k.closed||k.end-k.time!==span||k.end!==b.end-(i-j)*span)return null;
 }
 return {tf,b,v,i,data};
}
export function btcEntryGuard(s,all,verifiedOnly=false){
 if(!cryptoPair(s.market)||!lower[s.timeframe])return null;
 const dir=sign(s),at=Math.min(s.createdAt,s.sourceClosedAt);
 const extreme=s.htf?.some(x=>x.timeframe==='4h'&&x.closedAt<=at&&x.state==='extreme')||
   (s.timeframe==='4h'&&s.cryptoRegime?.state==='extreme');
 const views=lower[s.timeframe].map(tf=>snapshot(all,tf,at));
 if(verifiedOnly&&views.some(x=>!x))return null;
 // For a stop order, evaluate the trigger against both EMAs, not the pre-trigger quote.
 const stop=s.timeframe==='30m'&&s.btcM30Reverse&&s.orderType==='stop'&&s.trigger===s.entry;
 if(extreme&&views.some(x=>!x||dir*((stop?s.trigger:x.b.close)-x.v.fast)<=0))
  return 'BTC: H4 ekstrem, tunggu konfirmasi EMA20 timeframe bawah.';
 if(views.every(x=>x&&x.v.trend===-dir&&x.v.structureSide===-dir))
  return 'BTC: tren dan struktur timeframe bawah melawan entry.';
 return null;
}
export function btcEvidence(s,all,end,source){
 if(!s.btcGuardV1||!cryptoPair(s.market)||s.status!=='active'||!lower[s.timeframe])return;
 const dir=sign(s),since=Math.max(s.fillObservedAt,s.nonGoldProtectionFrom??0);
 const views=lower[s.timeframe].map(tf=>snapshot(all,tf,end));
 if(views.some(x=>!x||x.b.time<since||dir*(x.b.close-x.v.fast)>=0))return;
 const rev=source?.reversal;
 // A fill inside the first M15 candle requires a later M15 close AND fresh M5 confirmation.
 if(s.timeframe==='15m'&&rev?.side===-dir&&rev.confirmedAt===end&&rev.firstFrom<since&&
    rev.firstFrom>=s.filledAt&&rev.firstAt>since&&views[0].b.end===end)
  return {at:end,reason:'M15 berbalik setelah fill, dikonfirmasi M5'};
 for(const x of views){
  if(x.b.end!==end)continue;
  // ADA M15/M30: wait for source structure or M15 evidence, not an isolated M5 break.
  if(s.market==="ADAUSDT"&&x.tf==="5m")continue;
  const r=nonGoldSourceObservation(x.data,x.i,x.tf,s.market)?.reversal;
  if(r?.side===-dir&&r.firstFrom>=since)return {at:end,reason:'Break struktur '+x.tf+' terkonfirmasi'};
 }
 // Protect net profits after a retracement, without widening stops or using the fill candle.
 if(['15m','30m'].includes(s.timeframe)&&views.every(x=>x.b.end===end&&dir*(x.b.close-x.b.open)<0)){
  const m=views[0],p=m.data.bars[m.i-1];
  if(p.time>=since&&dir*(p.close-m.data.features[m.i-1].fast)<0){
   const risk=Math.abs(s.entry-s.sl);
   for(let j=m.i-2;j>=m.i-19;j--){
    const b=m.data.bars[j];
    if(b.time<since)break;
    if(dir*(b.close-s.entry)>=.5*risk&&dir*(b.close-m.b.close)>=.25*risk)
     return {at:end,profitOnly:true,reason:'Momentum '+s.timeframe+' melemah setelah dua konfirmasi M5'};
   }
  }
 }
 if(s.timeframe==='4h'&&views[1].b.end===end){
  const [m,h]=views;
  if(!views.every(x=>dir*(x.b.close-x.b.open)<0))return;
  // Protect a prior half-risk gain if both closed frames turn against H4.
  for(let j=m.i-1;j>=Math.max(0,m.i-19);j--){
   const b=m.data.bars[j];
   if(b.time<since)break;
   if(dir*(b.close-s.entry)>=.5*Math.abs(s.entry-s.sl))
    return {at:end,reason:'H4 kehilangan momentum pada M30 dan H1',protect:true};
  }
 }
}
export function btcExit(s,bar,e){
 if(!s.btcGuardV1||!cryptoPair(s.market)||!lower[s.timeframe]||!e||e.at!==bar.end||
   !nonGoldProtectionEligible(s,bar,bar.time,bar.end))return s;
 const dir=sign(s),c=s.costs??{},exit=Number((bar.close-dir*(c.slippage??0)).toFixed(8));
 const net=dir*(exit-s.entry)-(c.commission??0)-(c.spread??0);
 if(e.profitOnly&&net<=0)return s;
 if(!(s.riskWithCosts>0&&exit>0&&Number.isFinite(net))||(!e.protect&&!e.profitOnly&&net>=0))return s;
 return {...s,status:'cut',exit,r:Number((net/s.riskWithCosts).toFixed(8)),resolvedAt:bar.end,lastEvaluatedAt:bar.end,
 btcGuardExit:e,resolution:(net>0?'CUT PROFIT':net<0?'CUT LOSS':'IMPAS')+' · '+e.reason};
}
