import {symbols,setup,premium67,premium68,advance,completeHours} from './premium.mjs';
import {selectReplay} from './premium-history.mjs';
import {midnight} from '../lib/market-history.mjs';
import {totals,done,open} from '../lib/market-policy.mjs';
import {validBar} from '../lib/instruments.mjs';
export const start=midnight('2026-12-22'),hour=3600;
export function replay(data,asOf){
 const end=Math.min(start+24*hour,Math.floor(asOf/hour)*hour);
 if(!Number.isFinite(end)||end<start+13*hour)throw Error('Belum masuk sesi 22 Des');
 const gaps=[];
 const pools={'4.6.55':[],'4.6.67':[],'4.6.68':[],'55+tren14':[]};
 for(const id of symbols){
  const bars=(data[id]??[]).filter(b=>b.closed&&b.time>=start-hour&&b.end<=end);
  if(bars.some(b=>!validBar(b)||b.time%900||b.end!==b.time+900)||new Set(bars.map(b=>b.time)).size!==bars.length)throw Error(id+' M15 tidak valid');
  const hours=completeHours(bars.sort((a,b)=>a.time-b.time),end);
  for(let t=start-hour;t<end;t+=hour)if(!hours.some(b=>b.time===t)){
   if(t>=start+12*hour||hours.length<14)throw Error(id+' candle H1 sesi tidak lengkap');
   gaps.push({id,time:t});
  }
  for(let i=13;i<hours.length;i++){
   const t=hours[i].end,w=hours.slice(i-13,i+1),s=setup(id,w,t);
   if(!s)continue;
   const trend=(w.at(-1).close-w[0].open)*(s.side==='buy'?1:-1)>0;
   for(const [name,q] of [['4.6.55',s],['4.6.67',premium67(s,w)],['4.6.68',premium68(s,w)],['55+tren14',trend?s:null]]){
    if(q)pools[name].push(advance({...q,mode:'technical-replay'},hours.slice(i+1)));
   }
  }
 }
 // Block repeated same-direction exposure while the first order is open.
 const selected=[];
 const legs=s=>[s.market.slice(0,3)+s.side,s.market.slice(3)+(s.side==='buy'?'sell':'buy')];
 for(const s of selectReplay([...pools['4.6.55']])){
  if(!selected.some(x=>(!x.resolvedAt||x.resolvedAt>s.createdAt)&&legs(x).some(k=>legs(s).includes(k))))selected.push(s);
 }
 pools['55+eksposur']=selected;
 return Object.entries(pools).map(([model,pool])=>{
  const rows=selectReplay(pool),closed=rows.filter(done);
  return {model,end,gaps,issued:rows.length,pending:rows.filter(open).length,expired:rows.filter(s=>s.status==='expired').length,
   gross:totals(closed),after3:totals(closed.map(s=>({...s,pips:s.pips-3}))),rows};
 });
}
