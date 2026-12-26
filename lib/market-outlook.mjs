import {byId,aggregateBars} from './instruments.mjs';
// A live Azusa position must agree with both closed daily and weekly momentum.
// Use the nearest unbroken daily/weekly high or low beyond the last quote.
export function outlook(s,daily,weekly,quote,macro,now){
 if(!s||s.mode!=='live'||s.status!=='active'||s.directionHeld||!macro?.fresh||macro.blocked||!Number.isFinite(quote)||!(quote>0))return;
 const dir=s.side==='buy'?1:-1;
 if(macro.assetBias!==dir||dir*(s.tp-quote)<=0||dir*(quote-s.sl)<=0)return;
 const closed=bars=>bars.filter(b=>b.closed&&b.end<=now).slice(-20);
 const d=closed(daily),w=closed(weekly??aggregateBars(daily,'1w'));
 if(d.length<6||w.length<4||now-d.at(-1).end>3*86400||now-w.at(-1).end>10*86400)return;
 for(const bars of [d,w])if(dir*(bars.at(-1).close-bars.at(-4).close)<=0)return;
 const levels=[];
 for(const [frame,bars] of [['D1',d],['W1',w]]){
  const extreme=dir===1?Math.max(...bars.map(b=>b.high)):Math.min(...bars.map(b=>b.low));
  const value=Number(extreme.toFixed(byId[s.market].precision));
  if(dir*(value-quote)>0)levels.push({frame,value});
 }
 const best=levels.sort((a,b)=>dir*(a.value-b.value))[0];
 if(!best)return;
 const direction=dir>0?'Naik':'Turun';
 return {id:[s.market,s.side,best.frame,best.value].join('-'),market:s.market,engine:s.engine,direction,
  target:best.value,frame:best.frame,quote,reason:macro.reason,at:now,
  title:s.market+' · '+direction+' ke '+best.value+' ('+best.frame+')'};
}
