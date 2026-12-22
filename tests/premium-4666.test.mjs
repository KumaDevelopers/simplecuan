import test from 'node:test';
import assert from 'node:assert/strict';
import {premium66} from '../server/premium.mjs';
test('Premium 66 applies only in the release window and preserves the old signal',()=>{
 for(const [market,p,entry] of [['EURUSD',.0001,1.2],['EURJPY',.01,160]])for(const d of [-1,1]){
  const bars=Array.from({length:14},()=>({open:entry,close:entry-d*p}));
  const s={market,side:d===1?'buy':'sell',reasons:[],entry,sl:entry-d*19*p,sourceClosedAt:6*3600};
  const n=premium66(s,bars);
  assert.equal(n.version,'4.6.66');assert.equal(n.sl,s.sl);assert.equal(s.tp,undefined);
  assert.equal(Math.round(d*(n.tp-entry)/p),7);
  assert.equal(premium66({...s,sourceClosedAt:10*3600},bars),null);
  bars.at(-1).close=entry+d*p;assert.equal(premium66(s,bars),null);
 }
});
