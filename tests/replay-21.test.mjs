import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {start,end,loadDay,replayDay} from '../server/replay-21.mjs';
import {frames as seconds} from '../lib/instruments.mjs';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';
test('Replay is scoped to Dec 21 WIB and leaves the global strategy schedule intact',()=>{
 assert.equal(start,1797786000);
 assert.equal(end,1797872400);
 assert.equal(goldenStrategyVersion('XAUUSD',start+3600),'4.6.46');
 assert.equal(goldenStrategyVersion('BTCUSDT',start+3600),'4.6.57');
 assert.equal(goldenStrategyVersion('BTCUSDT',end),'4.6.57');
});
const page=async(symbol,tf,n,before)=>Array.from({length:n},(_,i)=>{
 const step=seconds[tf],time=before-(n-i)*step;
 return {time,end:time+step,closed:true,open:100,close:101,high:102,low:99,volume:12};
});
test('Checks paging, midnight cut-off, M5 fallback for missing M1, disallowed forex',async()=>{
 const f=await loadDay('BTCUSDT',page);
 assert.equal(f['5m'].length,2200);
 assert.equal(f['5m'].at(-1).end,end);
 const gold=await loadDay('XAUUSD',async(...a)=>(await page(...a)).filter(b=>a[1]!=='1m'||b.time!==end-120));
 assert.deepEqual(gold['1m'],[]);
 await assert.rejects(loadDay('XAUUSD',async(...a)=>(await page(...a)).filter(b=>a[1]!=='5m'||b.time!==end-300)),/Gap/);
 await assert.rejects(loadDay('GBPUSD',page),/Pair/);
});
for(const symbol of ['BTCUSDT','XAUUSD'])test('Engine smoke test with time-shifted fixture '+symbol,async()=>{
 const {frames,asOf}=JSON.parse(fs.readFileSync('tests/fixtures/check464/'+symbol+'.json'));
 const shift=Math.floor((end-asOf)/300)*300;
 for(const bars of Object.values(frames))for(const b of bars){b.time+=shift;b.end+=shift}
 if(symbol==='XAUUSD')frames['1m']=[];
 const result=replayDay(symbol,frames);
 assert.ok(result.rows.some(s=>Number.isFinite(s.pips)));
 for(const row of result.rows){
  assert.equal(row.version,symbol==='BTCUSDT'?'4.6.57':'4.6.64');assert.equal(row.mode,'technical-replay');
  assert.ok(row.createdAt>=start&&row.createdAt<end);
  if(['cut','sl','tp'].includes(row.status))assert.ok(row.resolvedAt>=start&&row.resolvedAt<end&&Number.isFinite(row.pips));
  else {assert.ok(['expired','cancelled','unresolved'].includes(row.status));assert.equal(row.pips,null)}
 }
});
