export const PAUSE='gold-leg-retest';
export function goldPause(bars,values,i){
  if(i<50)return [];
  const b=bars[i], f=values[i], a=values[i-1].atr, window=bars.slice(i-8,i+1);
  if(!(a>0)||window.some((x,k)=>!x.closed||(k&&window[k-1].end!==x.time)))return [];
  const d=Math.sign(f.fast-values[i-3].fast);
  if(!d||f.trend===-d||d*(b.close-f.fast)<0||b.high-b.low>2.35*a)return [];
  const low=x=>d===1?x.low:-x.high,high=x=>d===1?x.high:-x.low,c=d*b.close;
  const prev=window.slice(-5,-1),extreme=Math.max(...prev.map(high));
  const leg=c-d*window[0].close;
  const body=d*(b.close-b.open);
  const breakout=c>extreme+.03*a && body>.25*a;
  if(!breakout||leg>4*a||leg<1.5*a||body<.6*a||leg<2*a&&!prev.slice(-2).every(x=>d*(x.close-x.open)>0))return [];
  const pivot=low(b);
  if(c-pivot<.45*a||c-pivot>3*a)return [];
  return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:13,entry:d*(c-.12*a),structure:d*pivot,
    priceAction:{ema:d*(b.close-f.fast)/a,body:body/a,leg:leg/a,breakout,level:d*extreme,pivot:d*pivot,confirmationClosedAt:b.end},reasons:[
      `Close M5 melewati batas empat candle ${(d*extreme).toFixed(2)} searah EMA20. Pergerakan 8 candle ${(leg/a).toFixed(2)} ATR.`,
      `Limit 30 pip lebih dalam. Pivot invalidasi ${(d*pivot).toFixed(2)}. Batas waktu tiga candle M5.`]}];
}

// A pullback into the broken price band has a local invalidation level.
export function legRetest(bars,index,side,entry,atr){
  if(index<4||!(atr>0))return false;
  const b=bars[index],prior=bars.slice(index-4,index);
  const level=Math.max(...prior.map(x=>side===1?x.high:-x.low));
  return side*b.close>level+.03*atr && side*(b.close-b.open)>.25*atr &&
    side*(b.close-entry)>=.5*atr && (Math.abs(side*entry-level)<=.65*atr || side*(b.close-entry)>=.5*side*(b.close-b.open));
}
