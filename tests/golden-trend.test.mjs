import test from 'node:test';
import assert from 'node:assert/strict';
import {readTrend} from '../lib/golden-trend.mjs';
import {advanceGoldenSignal,GOLDEN_VERSION,evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {readFileSync} from 'node:fs';
const trend=(d)=>['15m','1h','4h'].map(frame=>({frame,bar:{close:100+d},f:{fast:100,slow:100-d,atr:1,structureSide:0},prior:{fast:100-d,close:100-d}}));
for(const d of [1,-1]){
 test('Final reverse direction must agree with trend '+d,()=>{
  const at=1796983200;
  const signal={market:'XAUUSD',side:d===1?'sell':'buy',entry:100,atr:2,sl:100+2*d,tp:100-3*d,
   status:'pending',version:GOLDEN_VERSION,mode:'live',executionTimeframe:'5m',timeframe:'30m',
   lastEvaluatedAt:at,createdAt:at,validFrom:at,expiresAt:at+900,reverseAtActivation:true,tick:.01};
  const bar={time:at,end:at+300,closed:true,open:100-.5*d,close:100+.2*d,high:101,low:99};
  const reject=advanceGoldenSignal(signal,{...bar,finalTrend:readTrend(trend(-d),d)});
  assert.equal(reject.status,'cancelled');
  const allowed=advanceGoldenSignal(signal,{...bar,finalTrend:readTrend(trend(d),d)});
  assert.equal(allowed.status,'active');assert.equal(allowed.side,d===1?'buy':'sell');
  assert.match(allowed.reasons.join(' '),/EMA20/);
  const limit={...signal,reverseAtActivation:false};
  assert.equal(advanceGoldenSignal(limit,{...bar,trendBlocked:true}).status,'active');
 });
}
test('No future candle or offset drift in technical replay',()=>{
 const input=JSON.parse(readFileSync('tests/fixtures/trend/XAUUSD-1796813499.json'));
 const options={trendGuard:true,limitEntryOffsetPolicy:true,goldFlexibleRoutes:true,goldAdaptiveDirection:true,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,wibSessionPolicy:true};
 const run=()=>evaluateGoldenSignals({...input,mode:'technical-replay',options}).signals;
 const rows=run();assert.ok(rows.length);
 for(const s of rows){
   assert.equal(s.limitOffset.pips,30);
   const trigger=s.activationSource??s;
   assert.ok(Math.abs(trigger.entry-s.limitOffset.baseEntry-(trigger.side==='sell'?3:-3))<1e-6);
 }
 for(const bars of Object.values(input.frames))bars.push({...bars.at(-1),time:input.asOf+1,end:input.asOf+301,high:9999,close:9999});
 assert.deepEqual(run(),rows);
});
