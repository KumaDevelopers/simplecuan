import {detailStart,midnight,keepDetail} from '../lib/market-history.mjs';
import {markets,byId,aggregateBars,bucketTime} from '../lib/instruments.mjs';
import {forexWeekday,day,open,decimal,pip,performance} from '../lib/market-policy.mjs';

export const symbols=markets.filter(m=>m.category==='Forex').map(m=>m.id);
export const periods=['15m','30m','1h','4h','1d','1w'];
const direction=s=>s.side==='buy'?1:-1;
const price=(id,num)=>Number(num.toFixed(byId[id].precision));
function trend(bars){
 const mean=n=>bars.slice(-n).reduce((v,b)=>v+b.close,0)/n;
 return Math.sign(mean(5)-mean(16));
}
// H1 uses actual hourly bars and independently confirmed H4, D1 and W1.
export function hourlyReplay(id,hours,h4,daily,weekly,start,stop){
 const rows=[],p=pip(id),round=x=>+x.toFixed(byId[id].precision);
 for(let i=15;i<hours.length;i++){
  const b=hours[i];
  if(!forexWeekday(b.end)||b.end<start||b.end>=stop)continue;
  const hour=(b.end/3600+7)%24;if(hour<7||hour>=20)continue;
  const bars=hours.slice(i-15,i+1);
  const inputs=[bars,...[h4,daily,weekly].map(series=>series.filter(x=>x.end<=b.end).slice(-16))];
  if(inputs.some(a=>a.length<16)||bars.slice(-5).some((x,j)=>x.time!==bars[j+10].end))continue;
  const votes=inputs.map(trend),d=votes[0],aligned=votes.filter(v=>v===d).length;
  const atr=bars.slice(-14).reduce((a,x)=>a+x.high-x.low,0)/14;
  if(!d||votes[1]!==d||aligned<4||atr<=0||b.high-b.low>2.2*atr||
     d*(b.close-b.open)<.5*atr||d*(b.close-hours[i-1].close)<=0||
     (d===1?b.close-b.low:b.high-b.close)<.65*(b.high-b.low))continue;
  const risk=Math.max(12,Math.ceil(1.25*atr/p)),target=Math.max(30,Math.ceil(1.65*risk));
  if(risk>35)continue;
  const entry=round(b.close-d*.25*atr);
  const s={id:'fx-h1-'+id+'-'+b.end,market:id,engine:'Premium',mode:'technical-replay',version:'4.6.52',
   timeframe:'1h',executionTimeframe:'1h',method:'H1 pullback',side:d>0?'buy':'sell',score:55+aligned*10,
   createdAt:b.end,issuedAt:b.end,sourceClosedAt:b.end,validFrom:b.end+3600,expiresAt:b.end+7200,
   status:'pending',entry,entryHigh:entry,entryLow:entry,tp:round(entry+d*target*p),sl:round(entry-d*risk*p),
   netRR:target/risk,atr,votes,reasons:[aligned+'/4 tren searah. Konfirmasi H1, H4, D1 dan W1.']};
  rows.push(advance(s,hours.slice(i+1)));
 }
 return rows;
}
export function confirmHourly(signal,m){
 const bars=m.filter(b=>b.closed&&b.end<=signal.sourceClosedAt).slice(-16);
 return bars.length===16&&trend(bars)===direction(signal)&&direction(signal)*(bars.at(-1).close-bars.at(-1).open)>0;
}
export function propose(id,frames,now){
 if(!forexWeekday(now))return null;
 const b=frames['15m'].at(-1),p=pip(id);
 if(!b||now-b.end>=900||b.end>now||periods.some(tf=>frames[tf].length<16))return null;
 const hour=(b.end/3600+7)%24;if(hour<7||hour>=20)return null;
 const votes=periods.map(tf=>trend(frames[tf])),d=votes[0];
 const aligned=votes.filter(v=>v===d).length;
 const bars=frames['15m'].slice(-15);
 const atr=bars.slice(1).reduce((sum,x,i)=>sum+Math.max(x.high-x.low,Math.abs(x.high-bars[i].close),Math.abs(x.low-bars[i].close)),0)/14;
 if(!d||aligned*10+35+Math.floor(Math.abs(b.close-b.open)/atr*5)<90||votes[1]!==d||atr<=0||d*(b.close-b.open)<.5*atr||b.high-b.low>2.2*atr)return null;
 // Require follow-through on M15 and at least one intraday trend confirmation.
 const location=d>0?b.close-b.low:b.high-b.close;
 if(location<.65*(b.high-b.low)||!votes.slice(2,4).includes(d)||
   d*(b.close-bars.at(-2).close)<=0)return null;
 // Avoid a late entry when M15 is extended against the H4 trend.
 if(votes[3]===-d && (votes[2]!==d || aligned<5))return null;
 if(bars.slice(1).some((x,i)=>x.time!==bars[i].end))return null;
 const entry=price(id,b.close-d*.25*atr),risk=Math.min(35,Math.max(12,Math.ceil(1.8*atr/p)));
 const target=Math.max(30,Math.ceil(1.65*risk));
 return {id:'fx-'+id+'-'+b.end,engine:'Premium',market:id,version:'4.6.52',mode:'live',method:'MTF pullback',timeframe:'15m',
  side:d===1?'buy':'sell',score:Math.min(100,aligned*10+35+Math.floor(Math.abs(b.close-b.open)/atr*5)),
  createdAt:now,issuedAt:now,validFrom:bucketTime(now,"15m")+900,expiresAt:bucketTime(now,"15m")+900+3600,
  entry,entryLow:entry,entryHigh:entry,tp:price(id,entry+d*target*p),sl:price(id,entry-d*risk*p),netRR:target/risk,
  status:'pending',votes,atr,sourceClosedAt:b.end,reasons:[aligned+'/6 timeframe searah. SL '+risk+' pip berdasarkan ATR M15.']};
}
export function advance(signal,bars){
 const s={...signal},p=pip(s.market),d=direction(s),risk=Math.abs(s.entry-s.sl);
 const finish=(status,exit,b)=>({...s,status,exit,resolvedAt:b.end,r:d*(exit-s.entry)/risk,pips:decimal(d*(exit-s.entry)/p)});
 for(const b of bars){
  if(!open(s)||!b.closed||b.time<(s.checked??s.validFrom))continue;
  if(s.status==='pending'&&!forexWeekday(b.time))return {...s,status:'expired',resolvedAt:Math.min(s.expiresAt,b.time)};
  if(s.status==='pending'&&b.time>=s.expiresAt)return {...s,status:'expired',resolvedAt:s.expiresAt};
  if(b.time>(s.checked??s.validFrom))return {...s,status:'unresolved',resolvedAt:b.time};
  s.checked=b.end;
  const worst=d===1?b.low:b.high,best=d===1?b.high:b.low;
  const pending=s.status==='pending';
  if(pending){
   if(d*(worst-s.entry)>0){if(b.end>=s.expiresAt)return {...s,status:'expired',resolvedAt:b.end};continue}
   s.status='active';s.filledAt=b.end;
  }
  // SL first on ambiguous candles. Do not credit highs before a limit fill.
  if(d*(worst-s.sl)<=0)return finish('sl',d*(b.open-s.sl)<0?b.open:s.sl,b);
  if(!pending&&d*(best-s.tp)>=0)return finish('tp',s.tp,b);
  const move=d*(b.close-s.entry);
  if(d*(b.close-b.open)<0&&(move>=15*p-1e-10||move<=-.65*risk))return finish('cut',b.close,b);
 }
 return s;
}
export async function scanPremium(old,now,history){
 const slot=bucketTime(now,'15m');
 const retry=old?.slot===slot&&old.retry&&now-(old.at??slot)>=180&&now-slot<900;
 if(old?.slot===slot&&!retry)return old;
 const state={...old,slot,at:now,rows:[],cache:{},diagnostics:{},retry:false},candidates=[];
 const cutoff=midnight(detailStart(now));
 const saved=(old?.rows??[]).filter(s=>keepDetail(s,cutoff));
 async function scan(id){
  const prior=saved.filter(s=>s.market===id),cache=old?.cache?.[id]??{};
  state.cache[id]=cache;
  const last=old?.diagnostics?.[id];
  if(retry&&last?.last===slot&&!last.error){
    state.rows.push(...prior);state.diagnostics[id]=last;return;
  }
  try{
   const raw=await history(id,'15m',200);
   const bars=raw.filter(b=>b.closed&&b.end<=now);
   const hourly=aggregateBars(bars,'1h').filter(b=>b.closed&&b.end<=now);
   const rows=prior.map(s=>advance(s,s.timeframe==='1h'?hourly:bars));
   state.rows.push(...rows);
   const gate=performance(rows,now);
   const info=state.diagnostics[id]={gate,last:bars.at(-1)?.end,reason:'Menunggu candle M15 terbaru'};
   if(!forexWeekday(now)){info.reason='Sabtu–Minggu WIB · rilis Forex tutup';return}
   if(info.last!==slot){state.retry=true;return}
   if(now-slot>=900){info.reason='Menunggu penutupan M15 berikutnya';return}
   if(prior.filter(s=>s.mode==='live'&&day(s.createdAt)===day(now)).length>=3){info.reason='Tiga rilis pair hari ini';return}
   if(rows.some(s=>s.mode==='live'&&open(s))){info.reason='Masih ada posisi atau limit';return}
   if(rows.some(s=>s.mode==='live'&&s.createdAt>now-14400)){info.reason='Jeda empat jam';return}
   const frames={'15m':bars,'30m':aggregateBars(bars,'30m'),'1h':aggregateBars(bars,'1h')};
   for(const tf of ['4h','1d']){
    const key=bucketTime(now,tf);
    if(cache[tf]?.key!==key)cache[tf]={key,bars:(await history(id,tf,tf==='1d'?160:32)).filter(b=>b.closed&&b.end<=now)};
    frames[tf]=cache[tf].bars;
   }
   frames['1w']=aggregateBars(frames['1d'],'1w');
   for(const tf of periods)frames[tf]=frames[tf].filter(b=>b.closed&&b.end<=now);
   info.inputs=Object.fromEntries(periods.map(tf=>[tf,frames[tf].slice(-16)]));
   let candidate=propose(id,frames,now);
   if(!candidate&&slot%3600===0){
    const [signal]=hourlyReplay(id,hourly,frames['4h'],frames['1d'],frames['1w'],slot,slot+1);
    if(signal&&confirmHourly(signal,bars))candidate={...signal,createdAt:now,issuedAt:now,mode:'live'};
   }
   info.reason=candidate?'Masuk peringkat':periods.some(tf=>frames[tf].length<16)?'Candle kurang: '+periods.filter(tf=>frames[tf].length<16).join(', '):'Konfirmasi belum cukup';
   if(candidate)candidates.push(candidate);
  }catch{
   state.retry=true;
   if(!state.diagnostics[id])state.rows.push(...prior);
   state.diagnostics[id]={...state.diagnostics[id],error:'Feed tidak tersedia'};
  }
 }
 for(let i=0;i<symbols.length;i+=3)await Promise.all(symbols.slice(i,i+3).map(scan));
 const count=state.rows.filter(s=>s.mode==='live'&&bucketTime(s.createdAt,'15m')===slot).length;
 for(const s of candidates.sort((a,b)=>b.score-a.score||a.market.localeCompare(b.market)).slice(0,Math.max(0,3-count))){
  state.rows.push(s);state.diagnostics[s.market].reason='Dirilis';
 }
 return state;
}
