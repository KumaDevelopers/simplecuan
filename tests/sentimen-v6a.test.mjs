import test from 'node:test';
import assert from 'node:assert/strict';
import {symbols,periods,changes,sentiment} from '../lib/sentiment.mjs';
import {symbols as forex} from '../server/premium.mjs';
import {verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {weakRetest,reverse} from '../lib/xau-v6a.mjs';
const series=d=>Array.from({length:90},(_,i)=>({time:i*60,end:(i+1)*60,open:200+i*d,close:200+i*d,low:199+i*d,high:201+i*d,closed:true}));
test('Golden and Premium universe and timeframes',()=>{
 assert.deepEqual(symbols,[...verifiedGoldenMarkets,...forex]);
 assert.equal(periods.length,8);
});
test('Closed candles, symmetric votes, stale and missing data',()=>{
 for(const d of [-1,0,1]){
  const bars=series(d),r=sentiment(bars,'1m',5401);
  assert.equal(r.buy+r.sell+r.neutral,25);assert.equal(r.rating,2+2*d);
  assert.equal(sentiment(bars,'1m',5610).stale,true);
  assert.deepEqual(sentiment([...bars,{...bars.at(-1),time:5400,end:5460,high:1e7,close:1e7,closed:false}],'1m',5401),r);
 }
 assert.equal(sentiment([],'1m',10),null);
});
test('No first-load spam, same rating, stale, duplicate or backwards alerts',()=>{
 const a={tf:'5m',rating:1,end:300};
 const first=changes({},[a],'XAUUSD');assert.equal(first.items.length,0);
 const next=changes(first.state,[{...a,end:600,rating:4}],'XAUUSD');
 assert.equal(next.items.length,1);
 assert.equal(changes(next.state,[a,{...a,end:600},{...a,end:900,rating:4},{...a,end:1200,stale:true}],'XAUUSD').items.length,0);
 assert.equal(changes(next.state,[a],'BTCUSDT').items.length,0);
});
test('XAU V6-A rejects weak M5 retests only',()=>{
 const s={market:'XAUUSD',timeframe:'5m',method:'gold-leg-retest',side:'sell'};
 const b={open:3593.885,high:3594.011,low:3588.193,close:3593.816};
 assert.ok(weakRetest(s,b));assert.ok(!weakRetest({...s,market:'ADAUSDT'},b));
 assert.ok(!weakRetest({...s,timeframe:'15m'},b));
});
test('V6-A waits for reversal after fill and ignores old positions',()=>{
 const s={market:'XAUUSD',side:'buy',status:'active',fillObservedAt:60,entry:100,tp:110,costs:{commission:.1,spread:.3,slippage:.1},riskWithCosts:5};
 const bar=(time,open,close)=>({time,end:time+60,open,close,low:Math.min(open,close)-.1,high:Math.max(open,close)+.1,closed:true});
 assert.equal(reverse(s,bar(60,105,104)).v6aMomentum,undefined);
 let a={...s,xauV6A:true};
 for(const b of [bar(60,100,107),bar(120,107,109),bar(180,109,108)]){a=reverse(a,b);assert.equal(a.status,'active')}
 assert.equal(reverse(a,bar(240,108,106)).status,'cut');
});
