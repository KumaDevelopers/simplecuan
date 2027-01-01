import test from 'node:test';
import assert from 'node:assert/strict';
import {nextScan} from '../server/market-clock.mjs';
test('M5 clock deduplicates calls and skips missed slots',()=>{
 for(const now of [0,14.99,15,16,300,315,1798810800.2]){
  const {slot,options}=nextScan(now);
  assert.equal(slot%300,15);
  assert.ok(options.delaySeconds>=1&&options.delaySeconds<=300);
  assert.equal(nextScan(slot).slot,slot+300);
  assert.equal(nextScan(slot-1).options.idempotencyKey,options.idempotencyKey);
 }
});
