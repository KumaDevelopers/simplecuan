import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceGoldenSignal,summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {goldenDailyReport} from '../lib/golden-daily.mjs';
import {goldDisplayReplay} from '../lib/gold-shared-history.mjs';
import {recoveredGoldBooks} from '../server/gold-history-recovered.mjs';
import {m5RetestIssue} from '../lib/gold-reclaim.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';

const t=1796790000, market={id:'XAUUSD',precision:2};
for(const d of [1,-1])for(const mode of ['live','technical-replay']){
 const side=d===1?'buy':'sell';
 const s={mode,market:market.id,version:'4.6.38',timeframe:'5m',executionTimeframe:'5m',
 side,status:'active',createdAt:t-600,filledAt:t-300,fillObservedAt:t,lastEvaluatedAt:t,
 entry:3700,sl:3700-5*d,tp:3700+10*d,tick:.01,profitProtection:true,
 costs:{spread:.2,commission:.1,slippage:.1}};
 const bar=(i,lo,hi,close,open=lo)=>({time:t+300*i,end:t+300*(i+1),closed:true,
 open:3700+d*open,low:3700+d*(d===1?lo:hi),high:3700+d*(d===1?hi:lo),close:3700+d*close});
 test(mode+' '+side+' M5 lock at 20 pips, no ratchet, no retroactive wick',()=>{
   const a=advanceGoldenSignal(s,bar(0,0,7.99,7.5));
   assert.equal(a.trailingStop,undefined);
   const b=advanceGoldenSignal(a,bar(1,0,8,6,7.5));
   assert.equal(b.status,'active');
   assert.equal(b.trailingStop.price,3700+d*1.4);
   const c=advanceGoldenSignal(b,bar(2,2,9.9,7,6));
   assert.deepEqual(c.trailingStop,b.trailingStop);
   const result=advanceGoldenSignal(c,bar(3,1,7,2,7));
   assert.equal(result.status,'cut');
   assert.equal(goldenRealizedAmount(result,market).value,10);
   assert.equal(advanceGoldenSignal(c,bar(3,6,10,9,7)).status,'tp');
   assert.equal(advanceGoldenSignal(s,bar(0,0,8,1)).trailingStop,undefined);
   assert.equal(advanceGoldenSignal({...s,filledAt:t,fillObservedAt:t+300},bar(0,0,8,5)).trailingStop,undefined);
   assert.ok(goldenRealizedAmount(advanceGoldenSignal(c,bar(3,-1,1,1,0)),market).value<10);
 });
 test('M5 retest '+mode+side,()=>{
   const x={...s,method:'gold-leg-retest',atr:4,priceAction:{channel:true,pivot:3700-d*.2}};
   assert.match(m5RetestIssue(x,{},d),/pivot/);
   assert.match(m5RetestIssue({...x,priceAction:{reclaim:true,level:3700+d}}, {},d),/reclaim/);
   assert.match(m5RetestIssue({...x,priceAction:{route:'momentum',body:.2}}, {},d),/momentum/);
   assert.equal(m5RetestIssue({...x,timeframe:'15m'}, {},d),null);
 });
}
test('archived daily SIM uses chart records once, isolated from LIVE',()=>{
 const records=goldDisplayReplay({market,goldRecoveryBooks:[...recoveredGoldBooks,...recoveredGoldBooks]});
 const report=mode=>goldenDailyReport(records,1797472800,summarizeGoldenSignals,mode,['5m']).days;
 const days=report('technical-replay');
 assert.equal(days['2026-12-15'].outcomes.closed,5);
 assert.equal(days['2026-12-14'].outcomes.closed,11);
 assert.equal(days['2026-12-14'].outcomes.wins,8);
 assert.equal(days['2026-12-13'],undefined);
 assert.equal(report('live')['2026-12-15'],undefined);
});
