import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goldResumption,m5RetestIssue,confirmedGoldImpulse} from '../lib/gold-reclaim.mjs';
import {goldenStrategyVersion,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
test('Gold version bump keeps ledger and BTC',()=>{
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.41');
 assert.ok(supportsGoldenSignalVersion('4.6.40'));
 assert.equal(goldenStrategyVersion('BTCUSDT'),'4.6.31');
});
for(const d of [1,-1])test('closed EMA retracement '+d,()=>{
 const bars=Array.from({length:60},(_,i)=>({time:300*i,end:300*(i+1),closed:true,
   open:3700-d,close:3700,high:3702,low:3698}));
 const values=bars.map((b,i)=>({fast:3700+d*(i-56),atr:4}));
 const [x]=goldResumption(bars,values,54);
 assert.equal(x.structure,3700-2*d);
 assert.equal(x.entry-d*3,3700-1.4*d);
 bars[55].high=9900;
 assert.deepEqual(goldResumption(bars,values,54),[x]);
 bars[54].closed=false;
 assert.deepEqual(goldResumption(bars,values,54),[]);
 bars[54].closed=true;bars[53].end--;
 assert.deepEqual(goldResumption(bars,values,54),[]);
 const signal={market:'XAUUSD',timeframe:'5m',method:x.method,priceAction:x.priceAction,entry:x.entry-d*3};
 const view={fast:d,quarter:d,hourDirection:d};
 assert.equal(m5RetestIssue(signal,view,d,3700-2*d),null);
 for(const k of Object.keys(view))assert.ok(m5RetestIssue(signal,{...view,[k]:0},d,3700-2*d));
 assert.equal(confirmedGoldImpulse({breakout:true,body:1.3},view,d),true);
 assert.equal(confirmedGoldImpulse({breakout:true,body:1.3},{...view,quarter:0},d),false);
 assert.equal(confirmedGoldImpulse({breakout:true,body:.9},view,d),false);
});
