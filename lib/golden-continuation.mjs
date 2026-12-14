// Confirmed directional close after a pause. The stop anchor comes from
// a pre-existing swing, not a fixed distance selected to fit the fee model.
export function continuation(bars,values,i,method,regime){
  if(i<50)return [];
  const b=bars[i],p=bars[i-1], f=values[i], a=values[i-1].atr;
  const d=Math.sign(b.close-b.open);
  if(!(a>0)||!d||d*(b.close-b.open)<.15*a||b.high-b.low>2.2*a||
    d*(b.close-p.close)<.1*a||d*(b.close-f.fast)<0||
    d*(f.fast-values[i-3].fast)<.05*a||f.trend===-d)return [];
  if(regime!==undefined&&(!regime||regime.shock||!(regime.volRatio>=.75)))return [];
  const seq=bars.slice(i-12,i+1);
  if(seq.some((x,k)=>!x.closed||(k&&x.time!==seq[k-1].end)))return [];
  const low=x=>d===1?x.low:-x.high, high=x=>d===1?x.high:-x.low;
  const c=d*b.close, range=b.high-b.low;
  if(high(b)-c>.32*range||c-d*f.fast>2.8*a)return [];
  const base=seq.slice(-5,-1);
  const swing=Math.min(...base.map(low),low(b));
  const correction=base.some(x=>d*(x.close-x.open)<-.1*a);
  const impulse=c>Math.max(...base.map(high))+.03*a;
  if(!impulse&&(!correction||c<high(p)-a*.08))return [];
  if(regime && (f.trend!==d || !correction || c-d*f.fast>1.8*a))return [];
  const origin=regime?Math.min(...seq.map(low)):swing;
  if(c-origin<.55*a||c-origin>(regime?5.5:2.8)*a)return [];
  const anchor=seq.findLast(x=>low(x)===origin);
  const structure=d*origin;
  return [{continuation:true,method,direction:d,anchor:anchor.time,
    entry:d*(c-.2*a),structure,patternQuality:13,
    ...(regime?{btcFlex:true,cryptoRegime:regime}:{priceAction:{pivot:structure,confirmationClosedAt:b.end}}),
    reasons:[(impulse?'Penembusan empat candle':'Koreksi dan close lanjutan')+
      ' searah kemiringan EMA20. Close '+b.close.toFixed(2)+', swing '+structure.toFixed(2)+'.']}];
}

// A wick through a prior extreme followed by a close back inside the range.
// The final offset price must still be inside the rejection area.
export function sweepReturn(bars,values,i,method,regime){
  if(i<50||regime!==undefined&&(!regime||regime.shock||!(regime.volRatio>=.8)))return [];
  const b=bars[i],a=values[i-1].atr,d=Math.sign(b.close-b.open),c=d*b.close;
  if(!d||!(a>0)||b.high-b.low>2.5*a||d*(b.close-b.open)<.12*a)return [];
  const low=x=>d===1?x.low:-x.high, high=x=>d===1?x.high:-x.low;
  if(high(b)-c>.32*(b.high-b.low))return [];
  for(const span of [12,24,36]){
    const history=bars.slice(i-span-1,i-1);
    const seq=bars.slice(i-span-1,i+1);
    if(seq.some((x,k)=>!x.closed||(k&&x.time!==seq[k-1].end)))break;
    const floor=Math.min(...history.map(low)),roof=Math.max(...history.map(high));
    const bottom=Math.min(low(b),low(bars[i-1]));
    if(bottom>floor+.15*a||bottom<floor-1.2*a||c-floor<.35*a||c>floor+.55*(roof-floor)||
       c-bottom>2.6*a||roof-c<1.4*a||values[i].efficiency>.5)continue;
    const structure=d*bottom;
    return [{sweepReturn:true,method,direction:d,structure,entry:d*(c-.15*a),
      anchor:history.findLast(x=>low(x)===floor).time,rangeRoof:d*roof,patternQuality:15,
      ...(regime?{btcFlex:true,cryptoRegime:regime}:{priceAction:{pivot:structure,confirmationClosedAt:b.end}}),
      reasons:['Uji batas '+span+' candle di '+(d*floor).toFixed(2)+', close kembali di dalam rentang pada '+b.close.toFixed(2)+'.']}];
  }
  return [];
}

// Retest of the last broken high/low after a fresh, directional close.
export function pivotRetest(bars,values,i,method){
  const b=bars[i],a=values[i-1]?.atr,d=Math.sign(b.close-b.open);
  if(!d||!(a>0)||i<50||d*(b.close-b.open)<.25*a||b.high-b.low>2.4*a)return [];
  const hi=x=>d===1?x.high:-x.low;
  if(hi(b)-d*b.close>.3*(b.high-b.low))return [];
  const seq=bars.slice(i-10,i+1);
  if(seq.some((x,k)=>!x.closed||(k&&x.time!==seq[k-1].end)))return [];
  for(const n of [10,6]){
    const hist=bars.slice(i-n,i),edge=Math.max(...hist.map(hi));
    const level=d*edge,dist=d*b.close-edge;
    if(dist<.12*a||dist>1.4*a||values[i].trend===-d)continue;
    const pivot=hist.findLast(x=>hi(x)===edge);
    return [{method,direction:d,anchor:pivot.time,retest:true,patternQuality:14,
      structure:d*(edge-.45*a),entry:d*Math.min(edge+.15*a,d*b.close-.12*a),
      priceAction:{level,confirmationClosedAt:b.end},
      reasons:['Close melewati batas '+n+' candle di '+level.toFixed(2)+'. Limit pada retest zona breakout.']}];
  }
  return [];
}

