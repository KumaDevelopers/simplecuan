// Compare old and new routes using identical data, source availability and costs.
// Replays are descriptive/in-sample; no strategy is marked verified.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {markets,byId} from '../lib/instruments.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {evaluateGoldenSignals,summarizeGoldenSignals,GOLDEN_FRAMES,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const dir=fileURLToPath(new URL('../server/snapshots/',import.meta.url));
const inputs=[];
for(const m of markets.filter(x=>x.category==='Crypto')){
 const rows=fs.readdirSync(dir).filter(x=>x.startsWith(m.id+'-')).map(x=>[x.slice(m.id.length+1,-5),JSON.parse(fs.readFileSync(path.join(dir,x)))]);
 if(!rows.length)continue;
 const frames=Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars]));
 inputs.push({market:m.id,name:m.id+' snapshot',frames,asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated)),costs:initialGoldenCosts(byId[m.id],frames['5m'].filter(b=>b.closed).at(-1).close)});
}
import {sharedOptions} from '../server/golden-shared.mjs';
import {totals} from '../lib/market-policy.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
for(const file of process.argv.slice(2))inputs.push(JSON.parse(fs.readFileSync(file)));
for(const input of inputs){
 const run=enabled=>{
 const options={...sharedOptions,btcHistory:true,compactFrom:0,qualityFrom:0,goldIntraday28:true,selectiveFrom:enabled?0:Infinity};
 const report=evaluateGoldenSignals({market:input.market,frames:input.frames,costs:input.costs,mode:'technical-replay',asOf:input.asOf,options});
 const rows=report.signals.map(s=>({...s,pips:goldenRealizedAmount(s,byId[input.market])?.value}));
 const t=totals(rows);
 return [rows.length,t.n,t.wr,t.net];
 };
 console.log(input.market,input.asOf,run(false),run(true))
}
