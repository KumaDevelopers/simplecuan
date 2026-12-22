import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {goldenStrategyVersion,evaluateGoldenSignals,GOLDEN_UI_VERSION} from '../lib/golden-engine.mjs';
import {from4664} from '../lib/risk-4664.mjs';
import {byId,frames as seconds} from '../lib/instruments.mjs';
import {sharedOptions,compatibleCheckpoint} from '../server/golden-shared.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
test('UI, checkpoint and WIB boundary',()=>{
 assert.equal(GOLDEN_UI_VERSION,'4.6.64');
 assert.equal(from4664,Date.parse('2026-12-21T16:00:00Z')/1000);
 for(const [id,old] of [['BTCUSDT','4.6.57'],['XAUUSD','4.6.46']]){
  assert.equal(goldenStrategyVersion(id,from4664-1),old);
  assert.equal(goldenStrategyVersion(id,from4664),id==='XAUUSD'?'4.6.64':old);
  assert.equal(goldenStrategyVersion(id,from4664+3600),old);assert.ok(!compatibleCheckpoint(id,'4.6.64'));assert.ok(compatibleCheckpoint(id,old));assert.ok(!compatibleCheckpoint(id,undefined));
 }
 for(const f of ['terminal','golden-panels']){
  const s=fs.readFileSync('components/'+f+'.tsx','utf8');
  assert.ok(!s.includes('4.6.54'));assert.match(s,/GOLDEN_UI_VERSION/);
 }
});
for(const id of ['BTCUSDT','XAUUSD'])test(id+' runs new rules on a shifted test clock and preserves old signal versions',()=>{
 const raw=JSON.parse(fs.readFileSync('tests/fixtures/check464/'+id+'.json'));
 // Move only the fixture clock by three whole weeks, not market prices. Functional test, not performance evidence.
 const shift=21*86400,asOf=Math.floor(raw.asOf)+shift;
 const frames=Object.fromEntries(Object.entries(raw.frames).map(([tf,rows])=>[tf,rows.map(s=>({...s,time:s.time+shift,end:s.time+shift+seconds[tf],closed:true})).filter(s=>s.end<=asOf)]));
 const market=byId[id];
 const input={market,frames,asOf,costs:initialGoldenCosts(market,frames['5m'].at(-1).close),options:{...sharedOptions,btcHistory:true,qualityFrom:0,compactFrom:0,goldIntraday28:true}};
 const report=evaluateGoldenSignals({...input,mode:'technical-replay'});
 const live=evaluateGoldenSignals({...input,mode:'live'});
 for(const r of [live,report])assert.equal(r.version,goldenStrategyVersion(id));
 const next=report.signals.filter(s=>s.createdAt>=from4664);
 assert.ok(next.length>0);
 assert.ok(next.every(s=>s.version===goldenStrategyVersion(id,s.createdAt)));
 assert.ok(!next.some(s=>id==='BTCUSDT'?s.adaptive4664:s.closeTrail4664));
 assert.ok(report.signals.filter(s=>s.createdAt<from4664).every(s=>s.version!=='4.6.64'));
});

import {calculate} from '../server/golden-shared.mjs';
import {goldDisplayReplay} from '../lib/gold-shared-history.mjs';
test('Gold rebuilds December 22 from the previous checkpoint and keeps archived SIM separate',()=>{
 const id='XAUUSD', midnight=from4664+3600, now=midnight+20*3600;
 const raw=JSON.parse(fs.readFileSync('tests/fixtures/check464/XAUUSD.json'));
 const shift=now-raw.frames['5m'].at(-1).end;
 const frames=Object.fromEntries(Object.entries(raw.frames).map(([tf,rows])=>[tf,rows.map(b=>({...b,time:b.time+shift,end:b.end+shift}))]));
 // A single M1 observation for the scanner, with the M5 fallback for past bars.
 frames['1m']=[{...frames['5m'].at(-1),time:now-60,end:now,closed:true}];
 const stale={id:'obsolete',market:id,mode:'technical-replay',version:'4.6.64',status:'tp',side:'buy',entry:3000,sl:2990,tp:3010,exit:3010,r:1,createdAt:midnight,resolvedAt:midnight+600};
 const prior={report:{signals:[]},replayReport:{signals:[stale],version:'4.6.64',evaluatedAt:now-60}};
 const data=calculate(id,prior,frames,null,[],now);
 assert.equal(data.report.version,'4.6.46');
 assert.equal(data.replayReport.version,'4.6.46');
 assert.ok(data.previousGoldSim.signals.some(s=>s.id===stale.id));
 assert.ok(!goldDisplayReplay(data).some(s=>s.id===stale.id));
 assert.ok(data.replayReport.signals.length>0);
 assert.ok(data.replayReport.signals.every(s=>s.createdAt>=midnight&&s.version==='4.6.46'&&!s.closeTrail4664));
});
