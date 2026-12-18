import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculate} from '../server/golden-shared.mjs';
import {readGolden} from '../server/golden-store.mjs';
import {btcReplayKey} from '../server/btc-replay-cache.mjs';
const d=JSON.parse(fs.readFileSync('tests/fixtures/trend/BTCUSDT-1797058586.json'));
test('BTC warm replay matches full calculation after DB roundtrip, including forming price changes',()=>{
 const run=(prior,frames,t)=>calculate('BTCUSDT',prior,frames,null,[],t);
 const withForming=structuredClone(d.frames);
 const last=withForming['5m'].at(-1);
 withForming['5m'].push({...last,time:last.end,end:last.end+300,closed:false});
 const first=JSON.parse(JSON.stringify(run(null,withForming,d.asOf)));
 assert.ok(first.btcMemo.key);
 withForming['5m'].at(-1).close+=1;
 const warm=run(first,withForming,d.asOf+15);
 const cold=run({...first,btcMemo:null},withForming,d.asOf+15);
 assert.equal(warm.btcMemo.key,first.btcMemo.key);
 assert.equal(warm.replayReport.candidates,first.replayReport.candidates);
 assert.deepEqual(JSON.parse(JSON.stringify(warm)),JSON.parse(JSON.stringify(cold)));
});
test('BTC replay invalidates on corrected history, availability, or M5 rollover',()=>{
 const input={frames:structuredClone(d.frames),asOf:Math.floor(d.asOf),options:{},costs:{},frameAvailability:Object.fromEntries(Object.keys(d.frames).map(tf=>[tf,{available:true}]))};
 const key=btcReplayKey(input);
 assert.ok(key);
 assert.notEqual(key,btcReplayKey({...input,asOf:input.asOf+300}));
 input.frameAvailability['1h'].available=false;
 assert.notEqual(key,btcReplayKey(input));
 input.frameAvailability['1h'].available=true;
 input.frames['5m'][0].volume+=5;
 assert.notEqual(key,btcReplayKey(input));
});
test('external reader never takes a compute lease',async()=>{
 const sql=async ([q])=>{assert.match(q,/^SELECT revision/);return [{revision:17,failed:false,payload:null}]};
 assert.deepEqual(await readGolden(sql,'XAUUSD',17),{revision:17,failed:false,data:null});
});
