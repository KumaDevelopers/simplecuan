import test from 'node:test';
import assert from 'node:assert/strict';
import {btcEntryIssue,BTC_RANGE,BTC_SWING,BTC_RETEST,BTC_PULLBACK} from '../lib/golden-btc-flex.mjs';

for(const side of ['buy','sell']){
 const d=side==='buy'?1:-1;
 const bars=[80,85,90,95,100].map(close=>({close:100+d*(close-100)}));
 const check=(params,rows=bars)=>btcEntryIssue({market:'BTCUSDT',side,method:BTC_RANGE,atr:10,entry:100-d*5,...params},rows,4);
 test('BTC range volume and depth '+side,()=>{
   assert.match(check({cryptoRegime:{volRatio:.8,slope:-d}}),/volume/);
   assert.equal(check({cryptoRegime:{volRatio:1.2,slope:-d}}),null);
   assert.match(check({method:BTC_PULLBACK,cryptoRegime:{state:'range'},entry:100-d*11}),/range/);
   assert.equal(check({entry:100-d*10}),null);
 });
 test('BTC final offset, momentum and causal inputs '+side,()=>{
   assert.match(check({method:BTC_SWING,entry:100-d*16}),/offset/);
   assert.equal(check({method:BTC_PULLBACK,entry:100-d*15}),null);
   assert.match(check({method:BTC_RETEST}),/retest/);
   assert.equal(check({method:BTC_RETEST},[...bars,{close:1000}]),check({method:BTC_RETEST}));
   assert.equal(check({market:'XAUUSD',method:BTC_RETEST}),null);assert.match(check({market:'ETHUSDT',method:BTC_RETEST}),/retest/);
 });
}
