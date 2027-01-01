// BTC V2.1. No retrospective entries. All timestamps are seconds.
import { btcVersion } from '../lib/golden-live-version.mjs';
export { btcVersion };
const method='btc-h1-trail';
const open=s=>s.status==='active'||s.status==='pending';
export const legacyOpen=book=>book?.signals?.some(s=>open(s)&&s.method!==method);
const round=x=>Math.round(x*100)/100;
const blacked=(windows,t)=>windows.some(w=>w.knownAt<=t&&w.from<=t&&t<w.until);
export function setup(hourly,now){
 const rows=hourly.filter(b=>b.closed&&b.end<=now).slice(-22);
 const bar=rows.at(-1);
 if(rows.length!==22||now-bar.end>=300||bar.end%3600||
    rows.some((b,i)=>b.end-b.time!==3600||(i&&b.time!==rows[i-1].end)||
     ![b.high,b.low,b.close,b.open,b.volume].every(Number.isFinite)||b.low<=0||b.volume<0))return null;
 const prior=rows.slice(1,-1);
 const atr=prior.reduce((sum,b,i)=>sum+Math.max(b.high,rows[i].close)-Math.min(b.low,rows[i].close),0)/20;
 const volume=prior.reduce((sum,b)=>sum+b.volume,0)/20;
 if(volume<=0||bar.volume<1.2*volume||atr<bar.close*.005||Math.abs(bar.close-bar.open)<=atr)return null;
 return {side:bar.close>bar.open?'buy':'sell',atr,at:bar.end,volumeRatio:bar.volume/volume};
}
function enter(plan,b,now){
 const d=plan.side==='buy'?1:-1;
 const entry=round(b.close*(1+d*.0002));
 const costs={spread:entry*.00015,commission:entry*.002,slippage:entry*.0002,assumed:true};
 const fee=costs.spread+costs.commission+costs.slippage;
 const risk=Math.max(plan.atr*3,entry*.005),riskWithCosts=risk+fee;
 const id='gm3:BTCUSDT:1h:'+plan.at+':'+plan.side+':'+method;
 return {id,setupKey:id,version:btcVersion,market:'BTCUSDT',timeframe:'1h',executionTimeframe:'5m',side:plan.side,
  method,mode:'live',tier:'GOLDEN',score:Math.min(100,80+Math.floor(10*plan.volumeRatio)),sourceClosedAt:plan.at,
  createdAt:now,issuedAt:now,validFrom:now,filledAt:now,fillObservedAt:now,expiresAt:now+86400,
  entry,entryLow:entry,entryHigh:entry,fillPrice:entry,sl:round(entry-d*risk),tp:round(entry+d*(2*riskWithCosts+fee)),
  atr:plan.atr,risk,riskWithCosts,netRR:2,costs,status:'active',tick:.01,exit:null,r:null,resolvedAt:null,
  reasons:['Impuls H1 terkonfirmasi, volume minimal 1,2× rata-rata dan ATR minimal 0,5%.'],
  startHigh:b.high,startLow:b.low,cursor:b.time,lastEvaluatedAt:now};
}
function advance(original,bars,windows,now){
 const s={...original},d=s.side==='buy'?1:-1;
 const {spread,commission,slippage}=s.costs,fee=spread+commission+slippage;
 function finish(status,price,t,resolution){
  const exit=round(price-d*slippage);
  return {...s,status,exit,resolvedAt:t,lastEvaluatedAt:t,resolution,
    r:((exit-s.entry)*d-spread-commission)/s.riskWithCosts};
 }
 for(const b of bars){
  if(b.time<s.cursor||b.time>now)continue;
  if(b.time!==s.cursor||![b.open,b.close,b.high,b.low].every(Number.isFinite))throw Error('BTC M5 gap');
  const first=b.time<=s.filledAt&&b.end>s.filledAt;
  const at=b.closed?b.end:now;
  if(!first&&(blacked(windows,b.time)||b.time>=s.expiresAt))
   return finish('cut',b.open,b.time,blacked(windows,b.time)?'Jeda berita':'Batas 24 jam');
  // Ignore extrema from before the first live quote.
  const low=first&&b.low>=s.startLow?b.close:b.low;
  const high=first&&b.high<=s.startHigh?b.close:b.high;
  const stop=s.trailingStop?.price??s.sl;
  if(d>0?low<=stop:high>=stop){
   const price=first?stop:d>0?Math.min(stop,b.open):Math.max(stop,b.open);
   return finish(s.trailingStop?'cut':'sl',price,at,s.trailingStop?'Trailing H1':'SL H1');
  }
  if(d>0?high>=s.tp:low<=s.tp)return finish('tp',s.tp,at,'TP H1');
  if(blacked(windows,at)||at>=s.expiresAt)return finish('cut',b.close,at,blacked(windows,at)?'Jeda berita':'Batas 24 jam');
  s.lastEvaluatedAt=at;
  if(!b.closed)break;
  const gain=(b.close-s.entry)*d-fee;
  if(gain>=.5*s.riskWithCosts){
   const price=round(s.entry+d*(fee+gain*.5));
   if((price-stop)*d>0)s.trailingStop={price,from:b.end,updatedAt:b.end,step:(s.trailingStop?.step??0)+1};
  }
  s.cursor=b.end;
 }
 return s;
}
export function stepBTC(previous,hourly,five,now,windows=[],allowed=true){
 const rows=previous.map(s=>open(s)&&s.method===method?advance(s,five,windows,now):s);
 const b=five.at(-1);
 if(!allowed||!b||b.closed||b.time>now||b.end<=now||!Number.isFinite(b.close)||b.close<=0||
  !Number.isFinite(b.updated)||Math.abs(b.updated/1000-now)>90||blacked(windows,now)||
  rows.some(s=>open(s)||s.resolvedAt>now-1500))return rows;
 const plan=setup(hourly,now);
 if(plan&&b.time===plan.at&&!rows.some(s=>s.method===method&&s.sourceClosedAt===plan.at))
  rows.push(enter(plan,b,now));
 return rows;
}
