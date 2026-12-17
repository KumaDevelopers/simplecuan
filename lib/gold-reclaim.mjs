import {PAUSE} from './golden-gold-pause.mjs';

export function goldActivityIssue(s,bars,i){
 if(s.market!=='XAUUSD'||i<20||s.reverseAtActivation)return null;
 const b=bars[i],v=bars.slice(i-20,i).map(x=>x.volume);
 if(!(b.volume>0)||v.some(x=>!(x>0)))return null;
 const mean=v.reduce((a,c)=>a+c,0)/v.length;
 const continuation=['gold-flex-pullback-v461','gold-snr-continuation-v432'].includes(s.method);
 if(s.method!==PAUSE && (!continuation||s.timeframe==='5m'))return null;
 const minimum=s.priceAction?.channel ? .85 : s.priceAction?.reclaim ? .70 : s.timeframe==='5m' ? 1 : .90;
 if(b.volume<mean*minimum && Math.sign(b.close-b.open)===(s.side==='buy'?1:-1))
   return 'Gold: volume konfirmasi di bawah '+Math.round(minimum*100)+'% rata-rata 20 candle.';
 return null;
}
export function goldReclaim(bars,values,i){
 if(i<54)return [];
 const b=bars[i],p=bars[i-1],f=values[i],a=values[i-1].atr;
 const d=Math.sign(b.close-b.open);
 const w=bars.slice(i-5,i+1);
 if(!d||!(a>0)||w.some((x,j)=>!x.closed||(j&&w[j-1].end!==x.time))||f.trend===-d)return [];
 const c=d*b.close, body=d*(b.close-b.open);
 const lo=x=>d>0?x.low:-x.high,hi=x=>d>0?x.high:-x.low;
 const pivot=Math.min(...w.slice(-2).map(lo)),level=Math.max(hi(p),hi(bars[i-2]));
 const strength=(c-lo(b))/(b.high-b.low);
 if(body<.12*a||b.high-b.low>2.25*a||strength<.6||c<d*p.close||c-pivot<.65*a||c-pivot>2.8*a)return [];
 if(Math.abs(c-d*f.fast)>1.5*a)return [];
 return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:13,entry:d*Math.min(hi(b),c+1.5),structure:d*pivot,
 priceAction:{level:d*level,pivot:d*pivot,body:body/a,reclaim:true,confirmationClosedAt:b.end},
 reasons:['Gold M5: penutupan menguat dekat EMA20, limit dihitung dari ujung candle dengan offset 30 pip.']}];
}

// Use signed prices to mirror the same levels for sell and buy. The engine
// applies the fixed $3 offset once, then checks costs, SL, RR and expiry.
export function goldChannelRetest(bars,values,i){
 if(i<54)return [];
 const b=bars[i],f=values[i],a=values[i-1].atr,w=bars.slice(i-5,i+1);
 const d=Math.sign(f.fast-values[i-3].fast);
 if(!d||!(a>0)||w.some((x,j)=>!x.closed||(j&&w[j-1].end!==x.time))||f.trend===-d)return [];
 const c=d*b.close,body=d*(b.close-b.open);
 const lo=x=>d>0?x.low:-x.high,hi=x=>d>0?x.high:-x.low;
 const pivot=Math.min(...w.slice(body>0?-3:-2).map(lo)),level=Math.max(...w.map(hi));
 if(b.high-b.low>2.25*a||c<d*f.fast||c-d*f.fast>1.5*a||(body<0&&f.trend!==d&&d*(b.close-f.fast)<.5*a)||body<-.5*a)return [];
 // Leave room for a pullback even when the channel edge is far away.
 const base=Math.min(level,c+3-.15*a);
 if(level-c>1.5*a||(level-c<.35*a&&body<.5*a)||Math.abs(body)<.12*a||base-3<pivot||c-base+3>a)return [];
 return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:12,entry:d*base,structure:d*pivot,
 priceAction:{level:d*level,pivot:d*pivot,body:body/a,channel:true,confirmationClosedAt:b.end},
 reasons:['Gold M5: retest kanal searah EMA20, offset limit 30 pip.']}];
}

// Compare the last four bars with the eight preceding them.
export function goldBaseRetest(bars,values,i){
 if(i<54)return [];
 const b=bars[i],a=values[i-1].atr,w=bars.slice(i-11,i+1);
 const d=Math.sign(b.close-b.open);
 if(!d||!(a>0)||w.some((x,j)=>!x.closed||(j&&w[j-1].end!==x.time)))return [];
 const c=d*b.close,body=d*(b.close-b.open);
 const lo=x=>d>0?x.low:-x.high,hi=x=>d>0?x.high:-x.low;
 const pivot=Math.min(...w.slice(-4).map(lo)),prior=Math.min(...w.slice(0,-4).map(lo)),level=Math.max(...w.map(hi));
 if(body<.25*a||body>1.25*a||Math.abs(pivot-prior)>.85*a||c-pivot<.5*a||c-pivot>1.75*a||c<d*bars[i-1].close||Math.abs(b.close-values[i].fast)>a)return [];
 const base=Math.min(level,c+3-.35*a);
 if(base-3<pivot||c-base+3>a)return [];
 return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:15,entry:d*base,structure:d*pivot,
 priceAction:{level:d*level,pivot:d*pivot,body:body/a,channel:true,baseRetest:true,confirmationClosedAt:b.end},
 reasons:['Gold M5: uji ulang zona dua swing dengan candle konfirmasi.']}];
}

// A fresh setup, timed at the confirmation close. Never backfill the prior limit.
export function goldChannelFollow(bars,values,i){
 if(i<55)return [];
 const prior=goldChannelRetest(bars,values,i-1)[0];
 if(!prior||prior.priceAction.body>=0)return [];
 const d=prior.direction,b=bars[i],p=bars[i-1],a=values[i-1].atr;
 const edge=d>0?p.high:p.low;
 if(!b.closed||b.time!==p.end||!(a>0)||d*(b.close-edge)<=0||
    d*(b.close-b.open)<.3*a||b.high-b.low>2*a||values[i].trend!==d)return [];
 const depth=d*(b.close-edge);
 if(depth<.15*a||depth>Math.min(3,a))return [];
 return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:13,entry:edge+d*3,structure:prior.structure,
 priceAction:{level:edge,pivot:prior.structure,body:d*(b.close-b.open)/a,channel:true,channelFollow:true,confirmationClosedAt:b.end},
 reasons:['Gold M5: close menembus candle koreksi kanal. Tunggu retest setelah konfirmasi.']}];
}

// Retest of the last closed directional bar, risk anchored at the swing.
export function goldMomentumRetest(bars,values,i){
 if(i<54)return [];
 const w=bars.slice(i-3,i+1),b=w[3],a=values[i-1].atr,d=Math.sign(b.close-b.open);
 if(!d||!(a>0)||w.some((x,j)=>!x.closed||j&&w[j-1].end!==x.time))return [];
 const low=x=>d>0?x.low:-x.high,c=d*b.close,r=b.high-b.low;
 if(r>2*a||r<.5*a||c-low(b)<.65*r||d*(b.close-w[2].close)<.15*a)return [];
 const pivot=Math.min(low(b),low(w[2])),depth=Math.min(3,.5*r);
 if(c-depth<=pivot||Math.abs(b.close-values[i].fast)>2*a)return [];
 return [{method:PAUSE,direction:d,anchor:b.time,patternQuality:12,entry:d*(c-depth+3),structure:d*pivot,
 priceAction:{level:d*(c-depth),pivot:d*pivot,body:d*(b.close-b.open)/a,channel:true,route:'momentum',confirmationClosedAt:b.end},
 reasons:['Gold M5: retest setelah penutupan kuat, invalidasi di luar swing.']}];
}

export function m5RetestIssue(signal,view,d) {
  if(signal.method!==PAUSE || signal.timeframe!=="5m" || signal.market!=="XAUUSD")return null;
  const p=signal.priceAction;
  if(p?.route==="momentum" && p.body<.5)
    return "Gold M5: body momentum kurang dari setengah ATR.";
  if(p?.reclaim && d*(signal.entry-p.level)<0)
    return "Gold M5: limit kembali melewati level reclaim.";
  if(p?.channel && !p.baseRetest && d*(signal.entry-p.pivot)<.15*signal.atr)
    return "Gold M5: jarak entry ke pivot kanal kurang dari 0,15 ATR.";
  if(view.fast===-d && view.quarter!==d)
    return "Gold M5: arah M5 berlawanan tanpa konfirmasi M15.";
  return null;
}
