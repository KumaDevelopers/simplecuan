// Versioned by entry time so active and already settled positions retain their execution rules.
export const from4664=Date.parse('2026-12-21T23:00:00+07:00')/1000;
export function entry4664(s,bars,index,strict){
 if(strict&&s.netRR<1.5)return 'Imbalan bersih kurang dari 1,5R';
 const d=s.side==='buy'?1:-1, b=bars[index];
 if(!b||!s.atr||index<3)return 'Struktur belum lengkap';
 const prior=bars.slice(index-3,index);
 const swing=d===1?Math.min(...prior.map(x=>x.low)):Math.max(...prior.map(x=>x.high));
 const stretched=d*(b.close-swing)>2*s.atr;
 const rejection=d*(b.close-b.open)>0&&d*(b.close-(b.high+b.low)/2)>0;
 const pullback=d*(b.close-s.entry)>=.25*s.atr;
 if(stretched&&!pullback&&!rejection)return 'Tunggu pullback atau penolakan harga';
 if(s.market==='BTCUSDT'&&stretched&&d*(s.sl-swing)>.35*s.atr&&!rejection)return 'Stop masih di dalam struktur';
}
export function trail4664(s,bar,openTime,end,stop){
 const d=s.side==='buy'?1:-1, tick=s.tick, target=d*(s.tp-s.entry);
 if(!(tick>0&&target>0&&bar.closed&&openTime>=(s.fillObservedAt??s.filledAt)))return s;
 const gold=s.market==='XAUUSD';
 if(gold&&![60,300].includes(end-openTime))return s;
 const previous=s.swing4664?.at===openTime?s.swing4664.rows:[];
 const rows=[...previous,d===1?bar.low:bar.high].slice(-3);
 const next={...s,swing4664:{at:end,rows}};
 const progress=d*(bar.close-s.entry)/target;
 const steps=gold?[[.75,.25],[.8,.4],[.9,.6],[.95,.75]]:[[.5,0],[.65,.2],[.8,.45],[.9,.7],[.95,.85]];
 const step=steps.findLast(([level])=>progress+1e-9>=level);
 if(!step)return next;
 const fees=(s.costs?.spread??0)+(s.costs?.commission??0)+(s.costs?.slippage??0);
 let lock=fees+step[1]*target;
 if(gold&&rows.length===3){
  const swing=d===1?Math.min(...rows):Math.max(...rows);
  lock=Math.max(fees,Math.min(lock,d*(swing-s.entry)-tick));
 }
 const price=Number((d*Math.ceil(d*(s.entry+d*lock)/tick-1e-8)*tick).toFixed(8));
 if(d*(price-stop)<tick/2||d*(bar.close-price)<tick/2||d*(s.tp-price)<tick/2)return next;
 return {...next,trailingStop:{price,from:s.trailingStop?.from??end,updatedAt:end,step:step[0],phase:'close',referencePrice:bar.close,lockFraction:(d*(price-s.entry)-fees)/target}};
}
// A later touch is diagnostic only. Never alter a position's booked result.
// Only count complete, contiguous post-exit windows, even when TP hit early.
export function afterExit4664(s,byTime,asOf){
 if(!['sl','cut'].includes(s.status)||s.status==='cut'&&!(s.r>0)||!Number.isFinite(s.resolvedAt)||s.resolvedAt+3600>asOf)return null;
 let hit=false;
 for(let t=s.resolvedAt;t<s.resolvedAt+3600;t+=300){
  const b=byTime.get(t);
  if(!b||!b.closed||b.end!==t+300||!Number.isFinite(b.high)||!Number.isFinite(b.low))return null;
  if(s.side==='buy'?b.high>=s.tp:b.low<=s.tp)hit=true;
 }
 return hit;
}
