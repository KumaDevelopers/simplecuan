// Inputs are aligned to the decision timestamp by the caller.
export function readTrend(rows, direction) {
  const votes = rows.map(({frame,bar,f,prior})=>{
    const slope=f.fast-prior.fast;
    const side=Math.sign(bar.close-f.fast);
    const confirmed=side*slope>.06*f.atr &&
      (side*(f.fast-f.slow)>0 || side*(bar.close-prior.close)>.85*f.atr);
    return {frame,side:confirmed?side:0,breakSide:f.structureSide,
      text:frame+' '+(confirmed?(side>0?'naik':'turun'):'netral')+
        ' (close '+bar.close.toFixed(2)+', EMA20 '+f.fast.toFixed(2)+')'};
  });
  const against=votes.filter(v=>v.side===-direction);
  const blocked=against.length>=2 || against.some(v=>v.breakSide===-direction) ||
    (against.some(v=>v.frame==='1h'||v.frame==='4h') && votes.some(v=>v.breakSide===-direction));
  return {blocked,fourHourDirection:votes.find(v=>v.frame==="4h")?.side,hourDirection:votes.find(v=>v.frame==="1h")?.side,quarter:votes.find(v=>v.frame==="15m")?.side,fast:votes.find(v=>v.frame==="5m")?.side,aligned:votes.filter(v=>v.side===direction).length,reason:votes.map(v=>v.text).join(' · ')};
}

// Break of a short consolidation after a directional leg. Use the existing
// flex risk planner, HTF validation, fee model, offset and expiry rules.
export function flagBreak(bars,values,i,method,regime){
  if(i<50)return [];
  const b=bars[i], f=values[i], a=values[i-1].atr,d=f.trend;
  if(!d||!(a>0)||b.high-b.low>2.1*a||d*(b.close-b.open)<.25*a||
     d*(b.close-f.fast)>2.4*a||d*(f.fast-values[i-3].fast)<.05*a)return [];
  if(regime!==undefined&&(!regime||regime.shock||!(regime.volRatio>=.6)))return [];
  const window=bars.slice(i-10,i+1);
  if(window.some((x,k)=>!x.closed||(k&&x.time!==window[k-1].end)))return [];
  const base=bars.slice(i-4,i);
  const edge=Math.max(...base.map(x=>d===1?x.high:-x.low));
  const floor=Math.min(...base.map(x=>d===1?x.low:-x.high));
  const c=d*b.close;
  if(c<edge+.03*a||c>edge+.95*a||edge-floor>2.6*a||edge-d*window[0].close<.8*a||
     !base.some(x=>d*(x.close-x.open)<0)||d*(b.close-b.open)<.45*(b.high-b.low))return [];
  const pivot=d*Math.min(floor,d===1?b.low:-b.high);
  return [{flag:true,method,direction:d,entry:regime?d*(c-.05*a):d*(edge-.1*a),breakEdge:d*edge,structure:pivot,anchor:base[0].time,patternQuality:13,
    ...(regime?{cryptoRegime:regime,btcFlex:true}:{priceAction:{pivot,confirmationClosedAt:b.end}}),
    reasons:['Close menembus konsolidasi 4 candle di '+(d*edge).toFixed(2)+' searah tren EMA20/50. Pivot '+pivot.toFixed(2)+'.']}];
}

// A retracement can resume before price breaks the whole consolidation.
// Require a directional rejection of EMA20 and a close past the prior body.
export function reclaim(bars,values,i,method,regime){
  if(i<50)return [];
  const b=bars[i],p=bars[i-1],f=values[i],d=f.trend,a=values[i-1].atr;
  if(!d || !(a>0) || d*(f.fast-f.slow)<.25*a || d*(f.fast-values[i-4].fast)<.10*a)return [];
  const leg=bars.slice(i-6,i+1);
  if(leg.some((x,k)=>!x.closed||(k&&x.time!==leg[k-1].end)||x.high-x.low>2.4*a))return [];
  if(regime!==undefined&&(!regime||regime.shock||!(regime.volRatio>=.8)))return [];
  const base=leg.slice(-4);
  const low=Math.min(...base.map(x=>d===1?x.low:-x.high));
  const c=d*b.close,ema=d*f.fast;
  if(low>ema+.4*a||low<ema-.75*a||c<ema+.15*a||c>ema+1.6*a||
     d*(b.close-b.open)<.2*a||c<Math.max(d*p.open,d*p.close)+.05*a||
     (d===1?b.high:-b.low)-c>.3*(b.high-b.low)||
     !base.slice(0,-1).some(x=>d*(x.open-x.close)>.15*a))return [];
  const pivot=d*low;
  return [{flag:true,method,direction:d,entry:d*(c-.25*a),structure:pivot,anchor:p.time,patternQuality:14,
    ...(regime?{cryptoRegime:regime,btcFlex:true}:{priceAction:{pivot,confirmationClosedAt:b.end}}),
    reasons:['Pantulan dekat EMA20 '+f.fast.toFixed(2)+' melewati badan candle sebelumnya. Pivot '+pivot.toFixed(2)+'.']}];
}
