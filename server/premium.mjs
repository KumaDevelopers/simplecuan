import {continueWeekend,recoverQuarterHours,resumable} from './fx-continuity.mjs';
import {detailStart,midnight,keepDetail} from '../lib/market-history.mjs';
import {markets,byId,aggregateBars,bucketTime} from '../lib/instruments.mjs';
import {forexWeekday,day,open,decimal,pip,performance} from '../lib/market-policy.mjs';

export const symbols=markets.filter(m=>m.category==='Forex').map(m=>m.id);
export const periods=['15m','30m','1h','4h','1d','1w'];
const direction=s=>s.side==='buy'?1:-1;
const price=(id,num)=>Number(num.toFixed(byId[id].precision));
// One decision per closed H1. The next full hour is reserved for publication.
export function completeHours(bars,now){
 const stamps=new Set(bars.filter(b=>b.closed&&b.end===b.time+900).map(b=>b.time));
 return aggregateBars(bars,'1h').filter(b=>b.closed&&b.end<=now&&[0,900,1800,2700].every(n=>stamps.has(b.time+n)));
}
export function setup(id,hours,now){
 const bars=hours.slice(-14),b=bars.at(-1);
 if(bars.length<14||!forexWeekday(now)||now<b.end||now-b.end>=900||
    bars.some(x=>!x.closed||x.end-x.time!==3600||x.end>b.end))return null;
 const hour=(b.end/3600+7)%24;
 if(hour<13||hour>=20||bars.at(-4).end!==b.end-10800)return null;
 const atr=bars.reduce((sum,x)=>sum+x.high-x.low,0)/14;
 const impulse=(b.close-bars.at(-4).close)/atr,d=Math.sign(impulse);
 if(!(atr>0)||!Number.isFinite(impulse)||Math.abs(impulse)<.6||b.high-b.low>2.5*atr)return null;
 const p=pip(id),risk=Math.max(12,Math.min(40,Math.ceil(1.75*atr/p)));
 const target=Math.ceil(.7*risk),entry=price(id,b.close+d*.05*atr);
 const validFrom=b.end+3600;
 const expiresAt=Math.min(validFrom+5*3600,b.end+(24-hour)*3600);
 return {id:'fx55-'+id+'-'+b.end,market:id,engine:'Premium',mode:'live',version:'4.6.55',
  timeframe:'1h',executionTimeframe:'1h',method:'H1 momentum',orderType:'stop',side:d>0?'buy':'sell',
  score:Math.min(100,60+10*Math.abs(impulse)),createdAt:now,issuedAt:now,sourceClosedAt:b.end,
  validFrom,expiresAt,status:'pending',entry,entryHigh:entry,entryLow:entry,
  tp:price(id,entry+d*target*p),sl:price(id,entry-d*risk*p),netRR:target/risk,atr,
  reasons:['Momentum 3 jam. Order stop berlaku mulai jam penuh berikutnya. Saat gap, TP dan SL mengikuti harga fill.']};
}
export function propose(id,frames,now){
 if(!forexWeekday(now))return null;
 return setup(id,frames['1h']??[],now);
}
function advanceStop(s,bars){
 const d=direction(s),p=pip(s.market),risk=Math.abs(s.entry-s.sl),target=Math.abs(s.entry-s.tp);
 const finish=(status,exit,b)=>({...s,status,exit,resolvedAt:b.end,r:d*(exit-s.entry)/risk,pips:decimal(d*(exit-s.entry)/p)});
 for(const b of bars){
  if(!open(s)||!b.closed||b.time<(s.checked??s.validFrom))continue;
  if(s.status==='pending'&&(b.time>=s.expiresAt||!forexWeekday(b.time)))return {...s,status:'expired',resolvedAt:Math.min(b.time,s.expiresAt)};
  if(b.time!==(s.checked??s.validFrom))continueWeekend(s,b);
  if(b.time!==(s.checked??s.validFrom)||b.end-b.time!==3600)return {...s,status:'unresolved',resolvedAt:b.time};
  s.checked=b.end;
  const worst=d>0?b.low:b.high,best=d>0?b.high:b.low,pending=s.status==='pending';
  if(pending){
   if(d*(best-s.entry)<0){
    if(b.end>=s.expiresAt)return {...s,status:'expired',resolvedAt:s.expiresAt};
    continue;
   }
   s.plan={entry:s.entry,tp:s.tp,sl:s.sl};s.trigger=s.entry;
   if(d*(b.open-s.entry)>0){
    s.entry=price(s.market,b.open);
    s.sl=price(s.market,s.entry-d*risk);s.tp=price(s.market,s.entry+d*target);
   }
   s.status='active';s.filledAt=b.end;
  }
  // A stop order must cross entry on its way to TP. Resolve ambiguity against the trade.
  if(d*(worst-s.sl)<=0)return finish('sl',d*(b.open-s.sl)<0?b.open:s.sl,b);
  if(d*(best-s.tp)>=0)return finish('tp',s.tp,b);
  const move=d*(b.close-s.entry);
  if(!pending&&d*(b.close-b.open)<0&&(move>=.35*risk||move<=-.35*risk))return finish('cut',b.close,b);
  if(!forexWeekday(b.end+3600))return finish('cut',b.close,b);
 }
 return s;
}
export function advance(signal,bars){
 if(signal.orderType==='stop')return advanceStop({...signal},bars);
 const s={...signal},p=pip(s.market),d=direction(s),risk=Math.abs(s.entry-s.sl);
 const finish=(status,exit,b)=>({...s,status,exit,resolvedAt:b.end,r:d*(exit-s.entry)/risk,pips:decimal(d*(exit-s.entry)/p)});
 for(const b of bars){
  if(!open(s)||!b.closed||b.time<(s.checked??s.validFrom))continue;
  if(s.status==='pending'&&!forexWeekday(b.time))return {...s,status:'expired',resolvedAt:Math.min(s.expiresAt,b.time)};
  if(s.status==='pending'&&b.time>=s.expiresAt)return {...s,status:'expired',resolvedAt:s.expiresAt};
  if(b.time>(s.checked??s.validFrom)&&!continueWeekend(s,b))return {...s,status:'unresolved',resolvedAt:b.time};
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
   const bars=await recoverQuarterHours(id,raw,prior,now,history);
   const hourly=completeHours(bars,now);
   const rows=prior.map(s=>{
    const series=s.orderType==='stop'||s.timeframe==='1h'?hourly:bars;
    if(!resumable(s,now))return advance(s,series);
    const {resolvedAt,gapAttempts=0,...rest}=s;
    const next=advance({...rest,status:'active'},series);
    if(next.status==='unresolved'||next.checked===s.checked||next.status==='active'&&next.checked<=resolvedAt)
      return {...s,gapAttempts:gapAttempts+1};
    return {...next,recoveredAt:now};
   });
   state.rows.push(...rows);
   const gate=performance(rows,now);
   const info=state.diagnostics[id]={gate,last:bars.at(-1)?.end,reason:'Menunggu candle M15 terbaru'};
   if(!forexWeekday(now)){info.reason='Sabtu–Minggu WIB · rilis Forex tutup';return}
   if(info.last!==slot){state.retry=true;return}
   if(now-slot>=900){info.reason='Menunggu penutupan M15 berikutnya';return}
   if(prior.filter(s=>s.mode==='live'&&day(s.createdAt)===day(now)).length>=3){info.reason='Tiga rilis pair hari ini';return}
   if(rows.some(s=>s.mode==='live'&&open(s))){info.reason='Masih ada posisi atau limit';return}
   if(slot%3600!==0){info.reason='Menunggu penutupan H1';return}
   if(rows.some(s=>s.mode==='live'&&bucketTime(s.createdAt,"15m")>slot-14400)){info.reason='Jeda empat jam';return}
   const frames={'15m':bars,'30m':aggregateBars(bars,'30m'),'1h':hourly};
   for(const tf of ['4h','1d']){
    const key=bucketTime(now,tf);
    if(cache[tf]?.key!==key){
     try{cache[tf]={key,bars:(await history(id,tf,tf==='1d'?160:32)).filter(b=>b.closed&&b.end<=now)}}
     catch{cache[tf]={key,bars:[]}}
    }
    frames[tf]=cache[tf].bars;
   }
   frames['1w']=aggregateBars(frames['1d'],'1w');
   for(const tf of periods)frames[tf]=frames[tf].filter(b=>b.closed&&b.end<=now);
   info.inputs=Object.fromEntries(periods.map(tf=>[tf,frames[tf].slice(-16)]));
   let candidate=propose(id,frames,now);
   info.reason=candidate?'Masuk peringkat':hourly.length<14?'Candle H1 kurang':'Menunggu momentum H1 dalam sesi';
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
