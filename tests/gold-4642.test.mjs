import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDecision,reviewedRows,combinedRows,combinedDaily,reviewDay} from '../lib/golden-combined.mjs';
import {signalVisuals} from '../lib/golden-display.mjs';
import {auditBars} from '../lib/gold-audit-bars.mjs';
const buy={id:'buy',market:'XAUUSD',timeframe:'5m',side:'buy',mode:'live',method:'retest',entry:3686.63,sourceClosedAt:1797390900,createdAt:1797390920,resolvedAt:1797391560,status:'sl',score:87,r:-1};
test('apply rules before display without mutating ledger or resurrecting duplicates',()=>{
 const sim={...buy,id:'replay',mode:'technical-replay',score:100};
 const state={market:{id:'XAUUSD'},signals:[buy],replayReport:{signals:[sim]}};
 assert.equal(reviewedRows(state).length,0);
 assert.deepEqual(combinedRows(state),[buy]);
 assert.equal(combinedDaily(combinedRows(state),1797478170).days[reviewDay].outcomes.stopLosses,1);
 assert.equal(signalVisuals(reviewedRows(state),{bars:auditBars,period:300}).labels.length,0);
});
test('eligibility independent of profit, original score and candle data required',()=>{
 for(const r of [1,-1]){
  assert.match(reviewDecision({...buy,r,status:'cut'}).reason,/90/);
  assert.match(reviewDecision({...buy,score:100,side:'sell',sourceClosedAt:1797414000,createdAt:1797414005,r,status:'cut'}).reason,/ATR/);
 }
 assert.equal(reviewDecision({...buy,score:null}).missing,true);
 assert.equal(reviewDecision({...buy,score:99,sourceClosedAt:buy.createdAt+60}).missing,true);
});
test('open positions, other dates, timeframes and assets unaffected',()=>{
 for(const patch of [{status:'active'},{status:'pending'},{createdAt:buy.createdAt+86400},{market:'BTCUSDT'},{timeframe:'15m'}])
  assert.equal(reviewDecision({...buy,...patch}).reason,null);
});
