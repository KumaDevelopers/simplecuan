import {validBar,aggregateBars} from '../lib/instruments.mjs';
const ny=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const boundary=t=>Object.fromEntries(ny.formatToParts(t*1000).map(part=>[part.type,part.value]));
// Restrict bridging to the exact FX weekend on this candle grid, including DST.
export function weekendGap(from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from%900||to%900||to-from<47*3600||to-from>49*3600)return false;
 const a=boundary(from),b=boundary(to);
 return a.weekday==='Fri'&&b.weekday==='Sun'&&a.hour==='17'&&b.hour==='17'&&a.minute==='00'&&b.minute==='00';
}
export function continueWeekend(s,b){
 const from=s.checked??s.validFrom;
 if(s.status!=='active'||!weekendGap(from,b.time))return false;
 s.weekendResumeAt=b.time;
 s.checked=b.time;
 return true;
}
export function resumable(s,now){
 return s.mode==='live'&&s.status==='unresolved'&&Number.isFinite(s.checked)&&Number.isFinite(s.filledAt)&&
  s.checked>=s.filledAt&&s.resolvedAt>s.checked&&now>=s.resolvedAt&&now-s.resolvedAt<7*86400&&
  s.exit==null&&s.r==null&&s.pips==null&&(s.gapAttempts??0)<3;
}
// Only one extra request per affected market and scan. Rebuild a missing
// quarter-hour from three confirmed five-minute candles, never interpolated prices.
export async function recoverQuarterHours(id,bars,rows,now,history){
 const ordered=new Map(bars.filter(b=>b.closed&&validBar(b)&&b.end===b.time+900&&b.end<=now).map(b=>[b.time,b]));
 const sorted=()=>[...ordered.values()].sort((a,b)=>a.time-b.time);
 const start=Math.min(...rows.filter(s=>s.mode==='live'&&(['active','pending'].includes(s.status)||resumable(s,now))).map(s=>s.checked??s.validFrom).filter(Number.isFinite));
 if(!Number.isFinite(start))return sorted();
 let expected=start;
 for(const b of sorted()){
  if(b.time<expected)continue;
  if(b.time>expected&&!weekendGap(expected,b.time)){
   try{
    const until=Math.min(b.time,expected+86400);
    const fine=await history(id,'5m',Math.ceil((until-expected)/300)+2,until);
    const lookup=new Map(fine.filter(x=>validBar(x)&&x.closed&&x.end===x.time+300&&x.end<=until).map(x=>[x.time,x]));
    for(let t=expected;t<until;t+=900){
     const trio=[0,300,600].map(n=>lookup.get(t+n));
     if(trio.every(Boolean)&&!ordered.has(t))ordered.set(t,aggregateBars(trio,'15m')[0]);
    }
   }catch{/* retain an explicit data gap until another scan obtains evidence */}
   break;
  }
  expected=b.end;
 }
 return sorted();
}
