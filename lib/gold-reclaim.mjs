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
