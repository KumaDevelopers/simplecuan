import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {history as onlineHistory,sharedOptions} from '../server/golden-shared.mjs';
import {symbols} from '../server/premium.mjs';
import {replayCandidates,selectReplay,premiumHistoryStart} from '../server/premium-history.mjs';
import {day,done} from '../lib/market-policy.mjs';
import {midnight} from '../lib/market-history.mjs';
import {GOLDEN_FRAMES,evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {byId,frames} from '../lib/instruments.mjs';
const offline=process.argv[3];
async function history(id,tf,n,before){
 if(!offline)return onlineHistory(id,tf,n,before);
 const bars=JSON.parse(readFileSync(join(offline,id+tf+'.json'),'utf8'));
 return bars.filter(b=>b.time<before).slice(-n);
}
const end=midnight('2026-12-19'),out=process.argv[2]||'.',results=[],errors={},trades=[];
function report(market,rows,start){
 for(let t=start;t<end;t+=86400){
  const date=day(t),issues=rows.filter(s=>day(s.createdAt)===date);
  const closed=rows.filter(s=>done(s)&&Number.isFinite(s.r)&&s.resolvedAt&&day(s.resolvedAt)===date);
  const wins=closed.filter(s=>s.r>0).length,n=closed.length;
  const row={date,market,issued:issues.length,closed:n,wins,wr_pct:n?+(100*wins/n).toFixed(2):'',net_R:+closed.reduce((a,s)=>a+s.r,0).toFixed(3)};
  results.push(row);
 }
 trades.push(...rows.filter(s=>(s.resolvedAt??s.createdAt)>=start));
}
try{
 const bars={};
 for(const tf of GOLDEN_FRAMES){
  const n=tf==='5m'?2200:tf==='15m'?800:400;
  let rows=[];
  for(let i=0;i<4&&rows.length<n;i++){
   const before=rows[0]?.time??end;
   const page=(await history('BTCUSDT',tf,Math.min(n-rows.length,1000),before)).filter(b=>b.closed&&b.end<=before);
   if(!page.length)break;
   rows=[...page,...rows];
  }
  if(rows.length<Math.min(n,100)||rows.at(-1).end<=end-frames[tf]||rows.some((b,i)=>i&&b.time!==rows[i-1].end))throw Error('Cakupan '+tf+' tidak lengkap');
  bars[tf]=rows.slice(-n);
 }
 const replay=evaluateGoldenSignals({market:byId.BTCUSDT,frames:bars,asOf:end,mode:'technical-replay',costs:initialGoldenCosts(byId.BTCUSDT,bars['5m'].at(-1).close),options:{...sharedOptions,btcHistory:true,qualityFrom:0,compactFrom:0}});
 report('BTCUSDT',replay.signals,midnight('2026-12-17'));
}catch(e){errors.BTCUSDT=e.message}
const all=[],covered=[];
for(const id of symbols){
 try{
 const raw={};
 for(const [tf,n] of Object.entries({'1h':300,'15m':1000,'4h':120,'1d':180}))raw[tf]=await history(id,tf,n,end);
 const r=replayCandidates(id,raw,premiumHistoryStart,end);
 if(r.first>premiumHistoryStart-16*3600||r.last<end-3600||r.frames['1w']<18||r.frames['4h']<65)throw Error('Cakupan terbatas');
 covered.push(id);all.push(...r.candidates);
 }catch(e){errors[id]=e.message}
}
const fx=selectReplay(all);
for(const id of covered)report(id,fx.filter(s=>s.market===id),premiumHistoryStart);
console.table(results);
console.log('Feed tidak lengkap:',errors);
const file=join(out,'SIM-4652-'+Date.now());
writeFileSync(file+'.json',JSON.stringify({mode:'SIM',timezone:'Asia/Jakarta',results,errors,trades},null,2));
if(results.length)writeFileSync(file+'.csv',[Object.keys(results[0]),...results.map(Object.values)].map(a=>a.join(',')).join('\r\n'));
console.log(file);
if(Object.keys(errors).length)process.exitCode=1;
