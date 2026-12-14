import test from 'node:test';
import assert from 'node:assert/strict';
import {btcZoneIssue,goldRetestIssue,btcImpulse} from '../lib/golden-zone.mjs';
import {liveGoldenCounterparts} from '../lib/golden-display.mjs';
const first={market:'BTCUSDT',mode:'live',id:'first',timeframe:'1h',side:'sell',entry:47406.15,sl:48051.4,createdAt:100,status:'pending'};
const other={...first,id:'second',timeframe:'30m',entry:47427.27,sl:47971.75,createdAt:101};
test('Same BTC exposure across scans and timeframes is blocked only while open',()=>{
 for(const status of ['active','pending']) assert.ok(btcZoneIssue(other,[{...first,status}]));
 for(const status of ['tp','sl','cut','cancelled','unresolved'])assert.equal(btcZoneIssue(other,[{...first,status}]),null);
 for(const change of [{side:'buy'},{market:'XAUUSD'},{createdAt:99},{entry:47800},{mode:'technical-replay'}])
  assert.equal(btcZoneIssue({...other,...change},[first]),null);
});
test('Only pending BTC simulations in an open LIVE zone are grouped',()=>{
 const sim={...other,mode:'technical-replay',timeframe:'15m',entry:47375.06,sl:47663.03};
 assert.equal(liveGoldenCounterparts([first],[sim]).get('second'),first);
 for(const status of ['active','tp','cut','sl']) assert.equal(liveGoldenCounterparts([first],[{...sim,status}]).size,0);
});
test('Volume expansion cannot bypass the shock filter or offset size',()=>{
 for(const r of [{shock:true,volRatio:3},{volRatio:1},{volRatio:2,atr:150}]){
   const bars=Array.from({length:60},()=>({open:100,close:105}));
   assert.deepEqual(btcImpulse(bars,[],55,r,'test'),[]);
 }
});
test('A partial recovery after a large adverse candle requires confirmation on Gold M5',()=>{
 const bars=[{open:100,close:100},{open:100,close:100},{open:100,close:95},{open:95,close:95},{open:95,close:98,low:94,high:99}];
 const s={market:'XAUUSD',timeframe:'5m',side:'buy',atr:4};
 assert.ok(goldRetestIssue(s,bars,4));
 bars[4].close=101;assert.equal(goldRetestIssue(s,bars,4),null);
});
