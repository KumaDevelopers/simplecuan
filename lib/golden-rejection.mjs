const beyondClose=(bars,t)=>bars.findLast(b=>b.closed&&b.end<=t)?.close;
// Project both sides onto the trade direction. Only use closed bars up
// to the publication time, even when evaluating a historical candidate.
export function goldRejectionIssue(s,m5){
 if(s.market!=='XAUUSD'||s.reverseAtActivation||!['5m','15m','30m','1h'].includes(s.timeframe)||!s.limitOffset)return null;
 const d=s.side==='buy'?1:-1;
 const broken=s.priceAction?.brokenLevel;
 if(Number.isFinite(broken)&&d*(s.entry-broken)<-.25*s.atr)return "Gold: limit akhir melewati level struktur yang ditembus lebih dari 0,25 ATR.";
 if(d*(beyondClose(m5,s.createdAt)-beyondClose(m5,s.sourceClosedAt))<-.65*s.atr)return "Gold: momentum sudah berbalik sejak close sumber."; 
 const bars=m5.filter(b=>b.closed&&b.end<=s.createdAt).slice(-12);
 const b=bars.at(-1);
 if(bars.length<12||s.createdAt-b.end>=300||bars.some((v,i)=>i&&bars[i-1].end!==v.time))return null;
 const high=v=>d===1?v.high:-v.low, low=v=>d===1?v.low:-v.high;
 const a=bars.slice(0,-1).reduce((sum,v)=>sum+v.high-v.low,0)/11;
 if(!(a>0))return null;
 const c=d*b.close, prev=bars.slice(0,-1), top=Math.max(...prev.map(high));
 const pivot=prev.findLastIndex(v=>high(v)===top);
 // A large rebound followed by a shallower second test leaves
 // the previous extreme unbroken. Wait before projecting through it.
 if(pivot<=7&&d*s.tp>top&&top-c>.5*a&&
    top-Math.min(...prev.slice(pivot+1,-1).map(low))>=2*a&&
    Math.max(...bars.slice(-2).map(high))<top-.5*a&&
    c>Math.min(...prev.slice(pivot+1).map(low))+a)
  return 'Gold: pullback tertahan setelah pantulan kuat M5. Target melewati ekstrem yang belum ditembus.';
 if(["30m","1h"].includes(s.timeframe))return null;
 // Require a break of the prevailing two-block structure before
 // fading a sustained sequence of higher highs/lows (or its mirror).
 const prior=bars.slice(-8,-4),recent=bars.slice(-4);
 if(Math.max(...recent.map(high))<Math.max(...prior.map(high))-.5*a &&
    Math.min(...recent.map(low))<Math.min(...prior.map(low))-.5*a &&
    c-d*prior[0].close < -a)
   return 'Gold: dua kelompok candle M5 masih membentuk tren berlawanan.';
 // A retest of an unbroken swing after a full ATR bounce.
 if(pivot<=8&&top-Math.min(...prev.slice(pivot+1).map(low))>=a &&
    c<=top+.1*a && d*s.tp>top && high(b)>=top-.5*a)
  return 'Gold: swing M5 sudah menolak harga. Tunggu penutupan tegas melewati level sebelum menargetkan sisi seberang.';
 // Do not fade an already-confirmed reversal at publication.
 if(d*(b.close-b.open)<-.65*a && d*(b.close-bars.at(-3).close)<-.8*a)
  return 'Gold: impuls M5 terbaru melawan rencana limit.';
 return null;
}
export function nearTargetReversal(s,b){
 if(!s.watchGoldRejection||s.status!=='pending'||s.reverseAtActivation||s.market!=='XAUUSD'||!b.closed)return false;
 const d=s.side==='buy'?1:-1;
 if(d*((d===1?b.low:b.high)-s.entry)<=0)return false;
 const extreme=d===1?b.high:b.low;
 const gap=d*(s.tp-extreme);
 const costs=Number(s.costs?.spread)+Number(s.costs?.commission)+Number(s.costs?.slippage);

 return gap>0&&gap<=Math.max(costs,.25*s.atr)&&d*(b.open-b.close)>.25*s.atr&&d*(s.tp-b.close)>=.5*s.atr;
}
