import {cryptoPair,btcScale} from "./crypto-units.mjs";
// Compare final prices, including the 200 USDT offset, while both plans
// are actionable. Closed outcomes remain in their original ledger.
export function sameBtcZone(a,b){
  if(!cryptoPair(a.market)||b.market!==a.market||a.side!==b.side)return false;
  const risk=Math.min(Math.abs(a.entry-a.sl),Math.abs(b.entry-b.sl));
  return risk>0 && Math.abs(a.entry-b.entry)<=Math.min(200*btcScale(a.market),.5*risk);
}
export function btcZoneIssue(next,book){
  const prior=book.find(s=>s.mode===next.mode && s.id!==next.id && s.createdAt<=next.createdAt &&
    ['active','pending'].includes(s.status) && sameBtcZone(s,next));
  return prior?'BTC: zona '+prior.side.toUpperCase()+' sudah dipakai '+prior.timeframe+' pada '+prior.entry+'.':null;
}
export function goldRetestIssue(s,bars,i){
  if(s.market!=='XAUUSD'||s.timeframe!=='5m'||s.reverseAtActivation||i<4)return null;
  const d=s.side==='buy'?1:-1, b=bars[i], recent=bars.slice(i-4,i);
  if(d*(b.close-b.open)>0 && (d===1?Math.min(b.open,b.close)-b.low:b.high-Math.max(b.open,b.close))<Math.abs(b.close-b.open)*.5){
    // After a strong counter candle a single partial rebound is not a reclaim.
    const shock=recent.slice(-2).find(x=>d*(x.open-x.close)>s.atr);
    if(shock && d*(b.close-shock.open)<0)return 'Gold: tunggu close melewati pembukaan impuls lawan.';
  }
  if(s.breakRetest && d*(s.entry-s.priceAction?.level)<-.35*s.atr)
    return 'Gold: limit setelah offset terlalu jauh kembali ke area sebelum breakout.';
  return null;
}

// Rejection of a prior swing after a retracement. Fees, volume, HTF,
// structural target and the mandatory offset are checked by btcOffsetPlan.
export function btcSwingRejection(bars,values,i,regime,method){
  if(i<55 || !regime || regime.shock || !(regime.volRatio>=.8))return [];
  const b=bars[i], d=Math.sign(b.close-b.open), a=regime.atr;
  if(!d || !(a>0) || d*(b.close-b.open)<.18*a || d*(b.close-bars[i-1].close)<.08*a)return [];
  const low=x=>d===1?x.low:-x.high,high=x=>d===1?x.high:-x.low,c=d*b.close;
  if(high(b)-c>.30*(b.high-b.low) || b.high-b.low>2.4*a || values[i].trend===-d)return [];
  const base=bars.slice(i-24,i+1);
  if(base.some((x,k)=>!x.closed||k&&base[k-1].end!==x.time))return [];
  const pivot=Math.min(...base.slice(-4).map(low));
  const roof=Math.max(...base.slice(0,-4).map(high));
  if(roof-c<1.5*a || c-pivot<.5*a || c-pivot>2.8*a)return [];
  for(let j=18;j>=2;j--){
    const level=low(base[j]);
    if(Math.abs(level-pivot)>.55*a || level>Math.min(...base.slice(j-2,j+3).map(low)) ||
       Math.min(...base.slice(j+1,-4).map(low))<level-.3*a ||
       Math.max(...base.slice(j+1,-3).map(high))-level<1.7*a)continue;
    const edge=d*Math.min(level,pivot);
    return [{method,btcFlex:true,cryptoRegime:regime,direction:d,anchor:base[j].time,
      entry:d*(c-.12*a),structure:edge,rangeRoof:d*roof,patternQuality:15,
      reasons:['BTC: penolakan pada uji ulang swing '+(d*level).toFixed(2)+' dengan close '+b.close.toFixed(2)+'.',
        'Target dibatasi tepi rentang '+(d*roof).toFixed(2)+'.']}];
  }
  return [];
}

// Volume-backed continuation after a break of the previous six bars.
// Require room between the breakout close and the originating swing.
export function btcImpulse(bars,values,i,r,method){
  if(!r||r.shock||!(r.volRatio>=1.15)||i<55)return [];
  const b=bars[i],d=Math.sign(b.close-b.open),a=r.atr,f=values[i];
  if(a<200||!d||f.structureSide!==d||d*(f.fast-values[i-3].fast)<=0||f.trend===-d)return [];
  const lo=x=>d===1?x.low:-x.high, hi=x=>d===1?x.high:-x.low;
  const leg=bars.slice(i-10,i),c=d*b.close;
  if(c<Math.max(...leg.slice(-6).map(hi))+.05*a || c-d*f.fast>2*a ||
     d*(b.close-b.open)<.6*a || b.high-b.low>2.2*a)return [];
  const base=Math.min(...leg.map(lo));
  if(c-base<1.8*a||c-base>4*a)return [];
  return [{method,btcFlex:true,cryptoRegime:r,direction:d,anchor:leg.findLast(x=>lo(x)===base).time,
    entry:d*(c-.12*a),structure:d*base,patternQuality:14,
    reasons:['BTC: close menembus enam candle dengan volume '+r.volRatio.toFixed(2)+' kali median. Asal impuls '+(d*base).toFixed(2)+'.']}];
}

// Check the final, offset-adjusted limit against the last known decision
// price. Require at least a quarter of the pullback distance ahead of the close.
export function goldRoomIssue(signal,close){
  if(signal.market!=='XAUUSD'||signal.reverseAtActivation||!signal.limitOffset)return null;
  const d=signal.side==='buy'?1:-1;
  const depth=d*(close-signal.entry),room=d*(signal.tp-close);
  return room<depth*.25 ? 'Gold: ruang ke TP kurang dari seperempat jarak ke limit akhir. Tunggu setup baru.' : null;
}
