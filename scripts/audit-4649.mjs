import fs from 'node:fs';
import {btcSetupIssue} from '../lib/btc-setup-quality.mjs';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {sharedOptions} from '../server/golden-shared.mjs';
import {day,done} from '../lib/market-policy.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
function stats(rows){
 const results=rows.filter(s=>done(s)&&Number.isFinite(s.r));
 const wins=results.filter(s=>s.r>0).length;
 return {issued:rows.length,closed:results.length,wins,wr:results.length?+(100*wins/results.length).toFixed(1):null,
  R:+results.reduce((n,s)=>n+s.r,0).toFixed(2),pips:+results.reduce((n,s)=>n+goldenRealizedAmount(s,byId.BTCUSDT).value,0).toFixed(1)};
}
for(const file of [...['november-btc','check464/BTCUSDT','trend/BTCUSDT-1796805740','trend/BTCUSDT-1797058586'].map(x=>'tests/fixtures/'+x+'.json'),...process.argv.slice(2)]){
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 const run=qualityFrom=>evaluateGoldenSignals({market:'BTCUSDT',mode:'technical-replay',asOf:Math.floor(data.asOf),frames:data.frames,costs:data.costs,
  options:{...sharedOptions,btcHistory:true,compactFrom:0,qualityFrom}}).signals;
 const old=run(undefined),updated=run(0);
 console.log(file,JSON.stringify({baseline:stats(old),updated:stats(updated)}));
 if(data.combined){
  const closed=data.combined.signals.filter(s=>done(s)&&s.resolvedAt);
  for(const rows of [closed,closed.filter(s=>day(s.resolvedAt)==='2026-12-17')]){
   console.log('Static screen, original distances, no replacement',JSON.stringify({original:stats(rows),remaining:stats(rows.filter(s=>!btcSetupIssue(s)))}));
  }
 }
}
