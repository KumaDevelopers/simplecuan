import {byId,aggregateBars} from './instruments.mjs';
// Quarterly swing targets, independent of the order ledger. A statistical
// projection from closed weekly candles, not a promise that price gets there.
const week=604800;
export function quarters(now,count=4){
 const d=new Date((now+25200)*1000),out=[];
 let year=d.getUTCFullYear(),q=Math.floor(d.getUTCMonth()/3);
 while(out.length<count){
  if(++q>4){q=1;year++}
  out.push({label:'Q'+q+' '+year,end:Date.UTC(year,q*3,1)/1000});
 }
 return out;
}
export function forecast(id,daily,weekly,quote,macro,dollar,now){
 const market=byId[id];
 if(!market||!Number.isFinite(quote)||quote<=0)return;
 const closed=bars=>bars.filter(b=>b.closed&&b.end<=now&&Number.isFinite(b.close)&&b.close>0).sort((a,b)=>a.end-b.end);
 let w=closed(weekly??[]);
 if(w.length<26)w=closed(aggregateBars(daily,'1w'));
 w=w.slice(-53);
 if(w.length<26||now-w.at(-1).end>2*week)return;
 const last=w.at(-1).close,returns=w.slice(1).map((b,i)=>Math.log(b.close/w[i].close));
 const mean=returns.reduce((a,b)=>a+b,0)/returns.length;
 const sigma=Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1));
 if(!(sigma>0))return;
 const rate=n=>Math.log(last/w.at(-1-n).close)/n;
 // Momentum is halved and capped so a short rally is not extrapolated for a year.
 const cap=.15*sigma,drift=Math.max(-cap,Math.min(cap,(rate(13)+rate(25))/4));
 const price=n=>Number(n.toFixed(market.precision));
 // Trend influence fades with distance (26-week time constant).
 const fade=26;
 const targets=quarters(now,5).map(q=>{
  const h=Math.max(0,(q.end-w.at(-1).end)/week),mid=drift*fade*(1-Math.exp(-h/fade)),band=.674*sigma*Math.sqrt(h);
  return {label:q.label,target:price(last*Math.exp(mid)),low:price(last*Math.exp(mid-band)),high:price(last*Math.exp(mid+band))};
 });
 const direction=Math.abs(drift)<.02*sigma?'Datar':drift>0?'Naik':'Turun';
 const note=macro?.fresh&&macro.status==='ready'&&macro.reason?macro.reason:'';
 const end=targets.at(-1);
 return {id:[id,w.at(-1).end,direction,targets[0].label].join('|'),market:id,direction,quarters:targets,weeks:w.length,quote,at:now,reason:note,
  source:'Candle mingguan · '+w.length+' minggu',title:id+' · '+direction+' · target '+end.label+' '+end.target};
}
