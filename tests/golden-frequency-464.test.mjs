import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateGoldenSignals, supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
import {continuation,pivotRetest,sweepReturn} from '../lib/golden-continuation.mjs';
const options={expand:true,trendGuard:true,goldFlexibleRoutes:true,btcFlexibleRoutes:true,limitEntryOffsetPolicy:true,
  goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,nonGoldProtection:true,
  goldAdaptiveDirection:true,wibSessionPolicy:true};
for(const [name,offset] of [['XAUUSD-1796813499',3],['BTCUSDT-1796805740',200]]){
 test(name+' validates new limits, reasons and no future data',()=>{
  const snapshot=JSON.parse(readFileSync('tests/fixtures/trend/'+name+'.json'));
  const run=()=>evaluateGoldenSignals({...snapshot,mode:'technical-replay',options}).signals;
  const rows=run();
  assert.ok(rows.some(s=>s.breakRetest||s.sweepReturn||s.continuation));
  assert.equal(rows.length,new Set(rows.map(s=>s.id)).size);
  for(const row of rows){
    const s=row.activationSource??(row.btcM30Reverse?{...row.sourcePlan,entry:row.trigger}:row);
    if(row.method==="btc-intraday"){
      assert.equal(row.market,"BTCUSDT");
      assert.equal(row.limitOffset.policy,"btc-adaptive");
      assert.equal(row.limitOffset.priceOffset,0);
      assert.equal(row.trigger??row.entry,row.limitOffset.baseEntry);
      assert.ok(row.netRR>=1.25);
    }else assert.ok(Math.abs(s.entry-row.limitOffset.baseEntry-(s.side==='buy'?-offset:offset))<1e-6);
    assert.ok(s.side==='buy'?s.sl<s.entry&&s.entry<s.tp:s.sl>s.entry&&s.entry>s.tp);
    assert.ok(row.reasons.length);
    if(row.sweepReturn)assert.ok((s.entry-row.edge)*(s.side==='buy'?1:-1)>0);
  }
  for(const bars of Object.values(snapshot.frames))bars.push({...bars.at(-1),time:snapshot.asOf+1,end:snapshot.asOf+301,close:100000,high:100000});
  assert.deepEqual(run(),rows);
 });
}
test('Retest mirrors the same closed structure and refuses gaps and forming bars',()=>{
 for(const d of [-1,1]){
  const bars=Array.from({length:51},(_,i)=>({closed:true,time:i*300,end:(i+1)*300,open:100,low:99.5,high:100.5,close:100}));
  Object.assign(bars[50],{close:100+d,high:d===1?101.1:100.1,low:d===1?99.9:98.9});
  const f=bars.map(()=>({atr:1,trend:d}));
  const read=()=>pivotRetest(bars,f,50,'test');
  assert.equal(read()[0].direction,d);
  bars[50].closed=false;assert.deepEqual(read(),[]);
  bars[50].closed=true;bars[48].time+=1;
  for(const fn of [continuation,pivotRetest,sweepReturn]) assert.deepEqual(fn(bars,f,50,'test'),[]);
 }
 assert.ok(supportsGoldenSignalVersion('4.6.3'));
});
