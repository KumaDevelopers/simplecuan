import {removedMarkets} from '../lib/market-december.mjs';
import {belowTarget,fxIssue} from '../lib/market-selection.mjs';
import {continueWeekend,recoverQuarterHours,resumable} from './fx-continuity.mjs';
import {detailStart,midnight,keepDetail} from '../lib/market-history.mjs';
import {markets,byId,aggregateBars,bucketTime} from '../lib/instruments.mjs';
import {forexWeekday,day,open,decimal,pip,performance} from '../lib/market-policy.mjs';
import {goldNewsWatch} from '../lib/golden-news-protection.mjs';

export const symbols=markets.filter(m=>m.category==='Forex'&&!removedMarkets.includes(m.id)).map(m=>m.id);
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
    bars.some((x,i)=>!x.closed||x.end-x.time!==3600||x.end>b.end||(i>0&&bars[i-1].end!==x.time)))return null;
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
// Forward-only edition. Keep setup() unchanged for the historical v4.6.55 replay.
export function premium66(signal,hours){
 if(!signal||hours.length<14)return null;
 const d=direction(signal),p=pip(signal.market);
 const hour=(signal.sourceClosedAt/3600+7)%24;
 if(hour<13||hour>=17||d*(hours.at(-1).close-hours.at(-14).open)>0)return null;
 const risk=Math.round(Math.abs(signal.sl-signal.entry)/p);
 const target=Math.ceil(.35*risk);
 return {...signal,version:'4.6.66',method:'H1 reversal',tp:price(signal.market,signal.entry+d*target*p),
  netRR:target/risk,reasons:[...signal.reasons,'Rilis 13–16 WIB. Momentum 3 jam melawan atau mendatar terhadap perubahan 14 jam. TP 35% jarak SL, dibulatkan ke atas.']};
}
// Legacy 4.6.67. Cost budget includes entry and exit together, in pips.
export function premium67(raw,bars){
 if(!raw||bars.length<14)return null;
 const h=(raw.sourceClosedAt/3600+7)%24;
 const d=direction(raw),p=pip(raw.market),budget=3;
 if(h<13||h>=15||raw.score>80||d*(bars.at(-1).close-bars.at(-14).open)<0)return null;
 const risk=Math.round(Math.abs(raw.entry-raw.sl)/p),target=risk+2*budget;
 return {...raw,version:'4.6.67',method:'H1 trend',tp:price(raw.market,raw.entry+d*target*p),
  netRR:(target-budget)/(risk+budget),costBudgetPips:budget,
  reasons:[...raw.reasons,'Rilis 13–14 WIB. Tren 14 jam mendukung momentum. RR rencana 1:1 dengan anggaran biaya 3 pip.']};
}
// 4.6.68: same selection as 4.6.67, opposite side. The old stop level becomes a
// limit order; the old SL distance becomes TP and the old TP distance becomes SL.
export function premium68(raw,bars){
 const s=premium67(raw,bars);
 if(!s)return null;
 const p=pip(s.market),reward=Math.abs(s.entry-s.sl)/p,risk=Math.abs(s.tp-s.entry)/p;
 return {...s,id:s.id.replace('fx55-','fx68-'),version:'4.6.68',method:'H1 reverse',orderType:'limit',
  side:s.side==='buy'?'sell':'buy',tp:s.sl,sl:s.tp,netRR:(reward-3)/(risk+3),
  reasons:['Eksperimen: arah dibalik dari 4.6.67. Order limit berlaku mulai jam penuh berikutnya. Uji historis belum menunjukkan keuntungan.']};
}
// SL is checked first, against the trade. No TP is credited on the fill candle,
// because the high or low may have printed before the limit filled.
function advanceLimit(s,bars){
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
   if(d*(worst-s.entry)>0){
    if(b.end>=s.expiresAt)return {...s,status:'expired',resolvedAt:s.expiresAt};
    continue;
   }
   s.plan={entry:s.entry,tp:s.tp,sl:s.sl};s.trigger=s.entry;
   if(d*(b.open-s.entry)<0){
    s.entry=price(s.market,b.open);
    s.sl=price(s.market,s.entry-d*risk);s.tp=price(s.market,s.entry+d*target);
   }
   s.status='active';s.filledAt=b.end;
  }
  if(d*(worst-s.sl)<=0)return finish('sl',d*(b.open-s.sl)<0?b.open:s.sl,b);
  if(!pending&&d*(best-s.tp)>=0)return finish('tp',s.tp,b);
  // Early profit exit, the mirror of the 4.6.67 early loss exit.
  if(!pending&&d*(b.close-b.open)>0&&d*(b.close-s.entry)>=.35*target)return finish('cut',b.close,b);
  if(!forexWeekday(b.end+3600))return finish('cut',b.close,b);
 }
 return s;
}
export function premium69(raw,frames){
 if(!raw)return null;
 const hours=frames['1h']??[],h4=frames['4h']??[];
 if(hours.length<14)return null;
 const bars=hours.slice(-14),b=bars.at(-1),d=direction(raw),atr=raw.atr;
 if(!(atr>0)||d*(b.close-b.open)<.15*atr||d*(b.close-bars[0].open)<=0)return null;
 const impulse=Math.abs(b.close-bars.at(-4).close)/atr;
 if(impulse<.85||impulse>1.75)return null;
 if(h4.length>=14){
  const h4Tail=h4.slice(-14),h4Last=h4Tail.at(-1),h4Prev=h4Tail.at(-2);
  const h4Atr=h4Tail.reduce((s,x)=>s+x.high-x.low,0)/14;
  if(h4Atr>0&&(d*(h4Last.close-h4Prev.close)<-.5*h4Atr||d*(h4Last.close-h4Tail[0].open)<-.8*h4Atr))return null;
 }
 return {...raw,version:'4.6.69',method:'H1 momentum+',
  reasons:[...raw.reasons,'Filter 4.6.69: konfirmasi close H1, tren 14 jam & H4 searah, tanpa kejar impuls ekstrem.']};
}
export function propose(id,frames,now){
 if(!symbols.includes(id)||!forexWeekday(now))return null;
 const raw=premium69(setup(id,frames['1h']??[],now),frames);
 return raw?swing(raw,frames,now):null;
}
export function swing(raw,frames,now){
 const d=direction(raw),p=pip(raw.market);
 const trend=tf=>{
  const bars=(frames[tf]??[]).filter(b=>b.closed&&b.end<=now).slice(-4);
  return bars.length===4&&d*(bars[3].close-bars[0].open)>0;
 };
 const confirmations=['4h','1d','1w'].filter(trend);
 const risk=Math.max(20,Math.ceil(1.75*raw.atr/p));
 const budget=3,rr=1.25+.25*confirmations.length;
 const target=Math.ceil((risk+budget)*rr+budget);
 return {...raw,version:'4.6.73',method:'H1 swing',costBudgetPips:budget,
  sl:price(raw.market,raw.entry-d*risk*p),tp:price(raw.market,raw.entry+d*target*p),
  netRR:(target-budget)/(risk+budget),
  reasons:[...raw.reasons,'Swing H1 · SL '+risk+' pip · TP '+target+' pip · Konfirmasi '+(confirmations.join(', ')||'H1')]};
}
function newsOverlap(newsWindows,id,time,end){
 if(!newsWindows?.length||!/USD/i.test(id))return null;
 return newsWindows.find(w=>w.knownAt<=end&&w.from<end&&w.until>time)||null;
}
function advanceStop(s,bars,newsWindows=[]){
 const d=direction(s),p=pip(s.market),risk=Math.abs(s.entry-s.sl),target=Math.abs(s.entry-s.tp);
 const finish=(status,exit,b,at=b.end)=>({...s,status,exit,resolvedAt:at,r:d*(exit-s.entry)/risk,pips:decimal(d*(exit-s.entry)/p)});
 for(const b of bars){
  if(!open(s)||!b.closed||b.time<(s.checked??s.validFrom))continue;
  if(s.status==='pending'&&(b.time>=s.expiresAt||!forexWeekday(b.time)))return {...s,status:'expired',resolvedAt:Math.min(b.time,s.expiresAt)};
  if(b.time!==(s.checked??s.validFrom))continueWeekend(s,b);
  if(b.time!==(s.checked??s.validFrom)||b.end-b.time!==3600)return {...s,status:'unresolved',resolvedAt:b.time};
  s.checked=b.end;
  const nw=newsOverlap(newsWindows,s.market,b.time,b.end);
  if(nw){
   if(s.status==='pending')return {...s,status:'cancelled',resolvedAt:Math.max(b.time,nw.from)};
   if(s.status==='active'&&(s.filledAt??s.createdAt)<=nw.from)return finish('cut',nw.from<=b.time?b.open:b.close,b,Math.max(b.time,nw.from));
  }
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
  if(!pending&&d*(b.close-b.open)<0){
   if(s.version==='4.6.73'){
    if((move>=risk||move<=-.70*risk)&&d*(b.close-b.open)<=-.30*risk)return finish('cut',b.close,b);
   }else if(s.version==='4.6.69'){
    if(move>=.45*risk||(move<=-.60*risk&&d*(b.close-b.open)<=-.25*risk))return finish('cut',b.close,b);
   }else if((move>=(s.version==="4.6.67"?risk+6*p:.35*risk))||move<=-.35*risk)return finish('cut',b.close,b);
  }
  if(!forexWeekday(b.end+3600))return finish('cut',b.close,b);
 }
 return s;
}
export function advance(signal,bars,newsWindows=[]){
 if(signal.orderType==='stop')return advanceStop({...signal},bars,newsWindows);
 if(signal.version==='4.6.68')return advanceLimit({...signal},bars);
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
// Only the last H1 release of the WIB session. Keep the original ranking and cap.
export function eveningSelection(candidates,issued=[]){
 const used=new Set();
 const key=s=>[s.sourceClosedAt,s.market.slice(0,3),s.side].join(':');
 for(const s of issued)used.add(key(s));
 return [...candidates].sort((a,b)=>b.score-a.score||a.market.localeCompare(b.market)).filter(s=>{
  if((s.sourceClosedAt/3600+7)%24!==19)return true;
  if(used.has(key(s)))return false;
  used.add(key(s));return true;
 });
}
export async function scanPremium(old,now,history,newsWindows=[]){
 const slot=bucketTime(now,'15m');
 const retry=old?.slot===slot&&old.retry&&now-(old.at??slot)>=180&&now-slot<900;
 if(old?.slot===slot&&!retry)return old;
 const state={...old,selectiveFrom:old?.selectiveFrom??now,slot,at:now,rows:[],cache:{},diagnostics:{},retry:false},candidates=[];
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
    if(!resumable(s,now))return advance(s,series,newsWindows);
    const {resolvedAt,gapAttempts=0,...rest}=s;
    const next=advance({...rest,status:'active'},series,newsWindows);
    if(next.status==='unresolved'||next.checked===s.checked||next.status==='active'&&next.checked<=resolvedAt)
      return {...s,gapAttempts:gapAttempts+1};
    return {...next,recoveredAt:now};
   });
   state.rows.push(...rows);
   const gate=performance(rows,now);
   if(cache['1d']?.key!==bucketTime(now,'1d')){
     try{cache['1d']={key:bucketTime(now,'1d'),bars:(await history(id,'1d',160)).filter(b=>b.closed&&b.end<=now)}}catch{}
   }
   const info=state.diagnostics[id]={gate,quote:bars.at(-1)?.close,last:bars.at(-1)?.end,reason:'Menunggu candle M15 terbaru'};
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
   const issue=candidate&&belowTarget(rows,now)&&fxIssue(candidate,frames);
   if(issue){info.reason=issue;return}
   const usdBlocked=candidate&&/USD/i.test(id)&&(goldNewsWatch(newsWindows,now)||goldNewsWatch(newsWindows,candidate.validFrom));
   if(usdBlocked){candidate=null;info.reason='Blok news USD (30 menit sebelum & sesudah)';}
   else info.reason=candidate?'Masuk peringkat':hourly.length<14?'Candle H1 kurang':'Menunggu swing H1 4.6.73 · 13–19 WIB';
   if(candidate)candidates.push(candidate);
  }catch{
   state.retry=true;
   if(!state.diagnostics[id])state.rows.push(...prior);
   state.diagnostics[id]={...state.diagnostics[id],error:'Feed tidak tersedia'};
  }
 }
 for(let i=0;i<symbols.length;i+=3)await Promise.all(symbols.slice(i,i+3).map(scan));
 const count=state.rows.filter(s=>s.mode==='live'&&bucketTime(s.createdAt,'15m')===slot).length;
 const usdKey=s=>/USD/i.test(s.market)?'USD:'+(s.market.startsWith('USD')?(s.side==='buy'?1:-1):(s.side==='buy'?-1:1)):s.market+':'+s.side;
 const seenUsd=new Set(state.rows.filter(s=>s.mode==='live'&&open(s)).map(usdKey));
 const picked=[];
 for(const s of candidates.sort((a,b)=>b.score-a.score||a.market.localeCompare(b.market))){
  const k=usdKey(s);
  if(seenUsd.has(k))continue;
  seenUsd.add(k);picked.push(s);
  if(picked.length>=Math.max(0,3-count))break;
 }
 for(const s of picked){
  state.rows.push(s);state.diagnostics[s.market].reason='Dirilis';
 }
 return state;
}
