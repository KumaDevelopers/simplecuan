import {byId,aggregateBars} from './instruments.mjs';
// Independent of the order ledger. Forecast distances are frozen at candle close.
export function forecast(id,daily,weekly,quote,macro,dollar,now,events=[]){
 const market=byId[id];
 if(!market||!macro?.fresh||macro.blocked||macro.status!=='ready'||!Number.isFinite(quote)||quote<=0)return;
 const closed=bars=>bars.filter(b=>b.closed&&b.end<=now&&[b.high,b.low,b.close].every(Number.isFinite)).sort((a,b)=>a.end-b.end).slice(-21);
 const d=closed(daily),w=closed(weekly??aggregateBars(daily,'1w'));
 if(d.length<15||w.length<8||now-d.at(-1).end>3*86400||now-w.at(-1).end>10*86400)return;
 const usd=id.startsWith('USD')?1:/USD(T)?$/.test(id)?-1:0;
 const dxy=dollar?.status==='ready'&&dollar.expiresAt>now?usd*dollar.direction:0;
 const bias=macro.assetBias||dxy;
 if(!bias||(dxy&&dxy!==bias))return;
 const dir=Math.sign(d.at(-1).close-d.at(-4).close);
 if(dir!==bias||dir*(w.at(-1).close-w.at(-4).close)<=0)return;
 function project(bars,ratio){
  const range=bars.slice(1).map((b,i)=>Math.max(b.high-b.low,Math.abs(b.high-bars[i].close),Math.abs(b.low-bars[i].close))).slice(-14);
  const atr=range.reduce((a,b)=>a+b,0)/range.length;
  const last=bars.at(-1).close;
  if(!(atr>0)||dir*(last-bars.at(-4).close)<.25*atr)return;
  const value=Number((last+dir*ratio*atr).toFixed(market.precision));
  if(value>0&&dir*(value-quote)>0&&Math.abs(value-quote)<2*atr)return value;
 }
 const day=project(d,.8),week=project(w,1);
 if(!day&&!week)return;
 const target=day??week,frame=day?'D1':'W1',direction=dir>0?'Naik':'Turun';
 const releases=events.filter(e=>macro.eventIds?.includes(e.id)).map(e=>e.title).filter(Boolean);
 const reason=[macro.assetBias?macro.reason:'Kalender AS tidak menunjukkan kejutan terukur.',...releases,
 dxy?'DXY 6 jam '+Number(dollar.changePct).toFixed(2)+'%':''].filter(Boolean).join(' · ');
 const key=[id,d.at(-1).end,w.at(-1).end,dir,day,week,...(macro.eventIds??[])].join('|');
 return {id:key,market:id,direction,day,week,target,frame,quote,reason,at:now,
  source:'Biquote · Kalender AS'+(dxy?' dan DXY H1':''),title:id+' · '+direction+' ke '+target+' ('+frame+')'};
}
