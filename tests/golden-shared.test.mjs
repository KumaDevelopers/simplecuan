import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {displayedGoldenCounterparts} from '../lib/golden-display.mjs';
import {calculate} from '../server/golden-shared.mjs';
import {sharedScan} from '../server/golden-store.mjs';
test('unresolved LIVE cannot hide finished SIM or convert it to LIVE',()=>{
 const sim={market:'XAUUSD',timeframe:'5m',method:'gold-leg-retest',side:'buy',sourceClosedAt:1797321000,id:'sim',mode:'technical-replay',status:'sl'};
 const live={...sim,id:'live',mode:'live',status:'unresolved'};
 assert.equal(displayedGoldenCounterparts([live],[sim]).size,0);
 assert.equal(displayedGoldenCounterparts([{...live,status:'sl'}],[sim]).size,1);
 assert.equal(sim.mode,'technical-replay');
});
test('two readers share committed server revision even with different local histories',async()=>{
 let saved,scans=0;
 const sql=async ([query],...params)=>{
   if(query.includes('SET owner_id=')&&query.includes('UPDATE'))return saved?[]:[{revision:0}];
   if(query.includes('SET payload=')){saved=params[0];return [{revision:1}]}
   return [{revision:1,payload:saved,failed:false}];
 };
 const scan=async market=>{
   scans++;
   const d=JSON.parse(fs.readFileSync('tests/fixtures/trend/BTCUSDT-1797058586.json'));
   return calculate(market,null,d.frames,null,[],d.asOf);
 };
 const one=await sharedScan(sql,'BTCUSDT',scan);
 const two=await sharedScan(sql,'BTCUSDT',scan);
 assert.equal(scans,1);
 assert.deepEqual(JSON.parse(JSON.stringify(one)),two);
 assert.ok(two.data.replayReport.signals.length);
});
test('a late worker cannot display its uncommitted revision',async()=>{
 const sql=async ([q])=>q.includes('RETURNING payload')?[{revision:0}]:q.includes('SELECT revision')?[{revision:0,failed:false}]:[];
 const r=await sharedScan(sql,'XAUUSD',async id=>({market:{id},updatedAt:1}));
 assert.equal(r.data,null);
});
