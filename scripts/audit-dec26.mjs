import {readFileSync} from 'node:fs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import {totals,day,done} from '../lib/market-policy.mjs';
for(const file of process.argv.slice(2)){
 const d=JSON.parse(readFileSync(file));
 const rows=d.combinedOriginal.filter(s=>day(s.createdAt)>='2026-12-01')
 .map(s=>({...s,pips:goldenRealizedAmount(s,byId[s.market])?.value}));
 const qualify=s=>s.score>=95&&Math.abs(s.tp-s.entry)>=Math.abs(s.entry-s.sl);
 console.log(d.market,day(d.asOf),rows.length,rows.filter(s=>Number.isFinite(s.filledAt)).length);
 for(const [name,group] of Object.entries({all:rows,candidate:rows.filter(qualify),late:rows.filter(s=>day(s.createdAt)>='2026-12-21'),lateCandidate:rows.filter(s=>day(s.createdAt)>='2026-12-21'&&qualify)})){
 console.log(name,JSON.stringify(totals(group)),['tp','sl','cut+','cut-'].map(k=>Math.round(group.filter(s=>s.status===k||(s.status==='cut'&&k===(s.pips>0?'cut+':'cut-'))).reduce((a,s)=>a+s.pips,0)*10)/10))
 }
 console.log(rows.filter(s=>done(s)).map(s=>s.timeframe+' '+s.pips).join(','))
}
// Alternative exit. Use only complete M5 paths after the observed fill.
// Earlier exits require a closed bar strictly before the original outcome.
for(const file of process.argv.slice(2)){
 const d=JSON.parse(readFileSync(file)),bars=d.frames['5m'].filter(b=>b.closed&&b.end<=d.asOf);
 const rows=d.combinedOriginal.filter(s=>day(s.createdAt)>='2026-12-01'&&done(s))
 .map(s=>({...s,pips:goldenRealizedAmount(s,byId[s.market])?.value}));
 const original=[],candidate=[];
 for(const s of rows){
  const start=Math.ceil((s.fillObservedAt??s.filledAt)/300)*300;
  const path=bars.filter(b=>b.time>=start&&b.end<s.resolvedAt);
  if(!path.length||path.at(-1).end+300<s.resolvedAt||path.some((b,i)=>b.time!==start+i*300||b.end-b.time!==300))continue;
  original.push(s);
  let peak=0,next=s;
  const dir=s.side==='buy'?1:-1;
  for(const b of path){
   const move=dir*(b.close-s.entry),risk=s.riskWithCosts;
   peak=Math.max(peak,move);
   if(move<=-.5*risk||(peak>=.75*risk&&move<=.5*peak)){
    const test={...s,status:'cut',exit:b.close-dir*s.costs.slippage};
    next={...test,pips:goldenRealizedAmount(test,byId[s.market]).value};
    break;
   }
  }
  candidate.push(next);
 }
 console.log(d.market,'M5',JSON.stringify([totals(original),totals(candidate)]));
 console.log('Net RR >= 1.5',JSON.stringify(totals(rows.filter(s=>s.netRR>=1.5))));
}
