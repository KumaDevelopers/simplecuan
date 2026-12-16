import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goldMomentumRetest} from '../lib/gold-reclaim.mjs';
for(const d of [-1,1]){
 test('Gold M5 momentum retest uses only contiguous completed bars '+d,()=>{
  const bars=Array.from({length:55},(_,i)=>({open:100,high:102,low:98,close:i===54?100+1.8*d:100,closed:true,time:i*300,end:(i+1)*300}));
  const values=bars.map(()=>({fast:100,atr:4}));
  const [s]=goldMomentumRetest(bars,values,54);
  assert.equal(s.direction,d);
  assert.equal(s.entry-3*d,100-.2*d);
  assert.equal(s.priceAction.confirmationClosedAt,bars.at(-1).end);
  assert.deepEqual(goldMomentumRetest([...bars,{close:0}],values,54),[s]);
  for(const change of [{closed:false},{time:0},{close:100},{high:115}])
   assert.deepEqual(goldMomentumRetest([...bars.slice(0,-1),{...bars.at(-1),...change}],values,54),[]);
 });
}
