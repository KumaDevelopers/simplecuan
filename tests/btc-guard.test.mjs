import test from 'node:test';
import assert from 'node:assert/strict';
import {btcEvidence,btcExit,btcEntryGuard} from '../lib/btc-guard.mjs';
import {advanceGoldenSignal} from '../lib/golden-engine.mjs';
const end=1800000000;
const signal={market:'BTCUSDT',version:'4.6.57',timeframe:'15m',status:'active',side:'buy',mode:'live',btcGuardV1:true,nonGoldProtection:true,entry:100,sl:90,tp:115,riskWithCosts:11,filledAt:end-1800,fillObservedAt:end-1500,lastEvaluatedAt:end-300,createdAt:end-1800,sourceClosedAt:end-1800,validFrom:end-1800,executionTimeframe:'5m',costs:{spread:.25,commission:.5,slippage:.25}};
function data(span,at=end){
 const bars=Array.from({length:22},(_,i)=>({time:at+(i-22)*span,end:at+(i-21)*span,closed:true,open:99,high:101,low:97,close:98,volume:5}));
 return {available:true,bars,features:bars.map(()=>({fast:100,atr:2,trend:-1,structureSide:0}))};
}
const m5=data(300),bar=m5.bars.at(-1),all={'5m':m5};
const src={reversal:{firstFrom:end-1800,firstAt:end-900,confirmedAt:end,side:-1}};
const e=btcEvidence(signal,all,end,src);
test('M15 partial first candle requires M5 and post-fill close',()=>{
 assert.ok(e);assert.equal(btcEvidence({...signal,fillObservedAt:end-900},all,end,src),undefined);
 assert.equal(btcEvidence(signal,{},end,src),undefined);
 assert.equal(btcExit(signal,bar,e).r,-.27272727);
});
test('SL and TP take precedence over an early exit',()=>{
 for(const [status,extreme] of [['sl',{low:89}],['tp',{high:116}]])
  assert.equal(advanceGoldenSignal(signal,{...bar,...extreme,btcEvidence:e}).status,status);
});
test('missing, stale, unfinished and gapped confirmations ignored',()=>{
 for(const i of [0,1,2,3]){
  const m=data(300);
  if(i===0)m.available=false;
  if(i===1)m.bars.pop();
  if(i===2)m.bars.at(-1).closed=false;
  if(i===3)m.bars.splice(10,1);
  assert.equal(btcEvidence(signal,{'5m':m},end,src),undefined);
 }
});
test('future bars ignored',()=>assert.deepEqual(btcEvidence(signal,{'5m':data(300,end+300)},end,src),e));
test('legacy signals, unrelated markets, stale evidence and settled trades unchanged',()=>{
 for(const p of [{btcGuardV1:false},{market:'XAUUSD'},{market:'EURUSD'},{status:'sl'},{timeframe:'5m'}]){
  const s={...signal,...p};assert.equal(btcExit(s,bar,e),s);
 }
 assert.equal(btcExit(signal,bar,{...e,at:end-300}),signal);
});
test('extreme H4 requires lower-frame agreement',()=>{
 const s={...signal,htf:[{timeframe:'4h',closedAt:end-1800,state:'extreme'}]};
 assert.ok(btcEntryGuard(s,{'5m':data(300,end-1800)}));
 assert.equal(btcEntryGuard({...s,side:'sell'},{'5m':data(300,end-1800)}),null);
});
test('H4 protects a prior gain only with both lower frames',()=>{
 const s={...signal,timeframe:'4h',filledAt:end-14400,fillObservedAt:end-14100};
 const a={'30m':data(1800),'1h':data(3600)};
 assert.equal(btcEvidence(s,a,end),undefined);
 Object.assign(a['30m'].bars.at(-3),{high:108,close:107});
 assert.ok(btcEvidence(s,a,end)?.protect);
 a['1h'].available=false;
 assert.equal(btcEvidence(s,a,end),undefined);
});
for(const [tf,f,span] of [['15m','5m',300],['30m','15m',900],['1h','15m',900],['4h','30m',1800]]){
 test(tf+' confirms adverse break on '+f,()=>{
  const s={...signal,timeframe:tf,fillObservedAt:end-14400,filledAt:end-14700};
  const a={'5m':data(300),'15m':data(900),'30m':data(1800),'1h':data(3600)};
  const bars=a[f].bars;
  for(const b of bars.slice(-2))Object.assign(b,{open:99,high:100,low:95,close:96});
  assert.ok(btcEvidence(s,a,end)?.reason.includes(f));
 });
}
test('M30 SELL STOP below both EMAs remains eligible before price crosses the trigger',()=>{
 const s={...signal,timeframe:'30m',side:'sell',btcM30Reverse:true,orderType:'stop',entry:97,trigger:97,htf:[{timeframe:'4h',state:'extreme',closedAt:signal.createdAt}]};
 const a={'5m':data(300,s.createdAt),'15m':data(900,s.createdAt)};
 for(const d of Object.values(a))Object.assign(d.bars.at(-1),{close:101,high:102});
 assert.equal(btcEntryGuard(s,a),null);
 assert.ok(btcEntryGuard({...s,entry:102,trigger:102},a));
});
test('M15 can still enter with agreement and missing data cannot invalidate old SIM',()=>{
 const s={...signal,htf:[{timeframe:'4h',state:'extreme',closedAt:signal.createdAt}]};
 assert.equal(btcEntryGuard(s,{},true),null);
 const d=data(300,s.createdAt);
 Object.assign(d.bars.at(-1),{close:101,high:102});
 assert.equal(btcEntryGuard(s,{'5m':d}),null);
});
for(const tf of ['15m','30m'])test(tf+' profit protection requires positive net after fees',()=>{
 const s={...signal,timeframe:tf,entry:96,sl:86,filledAt:end-7200,fillObservedAt:end-6900};
 const a={'5m':data(300),'15m':data(900)};
 Object.assign(a['5m'].bars.at(-4),{high:103,close:102});
 const ev=btcEvidence(s,a,end);
 assert.ok(ev?.profitOnly);
 assert.ok(btcExit(s,bar,ev).r>0);
 assert.equal(btcExit(s,{...bar,close:97},ev),s);
});

for(const side of ['buy','sell'])for(const timeframe of ['15m','30m']){
 test('ADA '+side+' '+timeframe+' ignores isolated M5 structure and retains SL',()=>{
  const s={...signal,side,timeframe,market:'ADAUSDT',sl:side==='buy'?90:110,tp:side==='buy'?115:85};
  const a={'5m':data(300),'15m':data(900)};
  for(const b of a['5m'].bars.slice(-2))Object.assign(b,{open:99,high:100,low:95,close:96});
  if(side==='sell')for(const x of Object.values(a))for(const b of x.bars)
    Object.assign(b,{open:200-b.open,close:200-b.close,high:200-b.low,low:200-b.high});
  const last=a['5m'].bars.at(-1);
  assert.ok(btcEvidence({...s,market:'BTCUSDT'},a,end)?.reason.includes('5m'));
  assert.equal(btcEvidence(s,a,end),undefined);
  assert.equal(advanceGoldenSignal(s,{...last,...(side==='buy'?{low:89}:{high:111})}).status,'sl');
 });
}
test('ADA M30 can still exit on confirmed M15 reversal',()=>{
 const a={'5m':data(300),'15m':data(900)};
 for(const b of a['15m'].bars.slice(-2))Object.assign(b,{open:99,high:100,low:95,close:96});
 const s={...signal,market:'ADAUSDT',timeframe:'30m',fillObservedAt:end-3600,filledAt:end-3900};
 assert.match(btcEvidence(s,a,end).reason,/15m/);
});
