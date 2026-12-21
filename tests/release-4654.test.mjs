import test from 'node:test';
import assert from 'node:assert/strict';
import {forexWeekday,distribute} from '../lib/market-policy.mjs';
import {midnight} from '../lib/market-history.mjs';
import {scanPremium,propose} from '../server/premium.mjs';
import {selectReplay} from '../server/premium-history.mjs';
import {btcSetupIssue} from '../lib/btc-setup-quality.mjs';
import {supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
test('Weekend WIB blocks Forex live, replay and free releases without blocking BTC',async()=>{
 const sat=midnight('2026-12-19');
 assert.equal(forexWeekday(sat-1),true);
 assert.equal(forexWeekday(sat+172800),true);
 for(const now of [sat,sat+43200,sat+86400,sat+172799]){
  assert.equal(forexWeekday(now),false);
  const s={id:'fx',engine:'Premium',market:'EURUSD',createdAt:now,filledAt:now,status:'active',score:95,mode:'live'};
  assert.equal(distribute([],[s],now).rows.length,0);
  assert.equal(distribute([],[{...s,market:'BTCUSDT',engine:'Golden'}],now).rows.length,1);
  assert.equal(selectReplay([s]).length,0);
  assert.equal(propose(s.market,{},now),null);
  const r=await scanPremium(null,now,async()=>[]);
  assert.equal(r.rows.length,0);
  assert.match(r.diagnostics.EURUSD.reason,/Sabtu/);
 }
});
test('BTC release checks directional acceleration and range alignment',()=>{
 assert.ok(supportsGoldenSignalVersion('4.6.52'));
 for(const d of [-1,1]){
 const s={market:'BTCUSDT',timeframe:'5m',side:d===1?'buy':'sell',entry:100,sl:100-d,atr:1,sourceClosedAt:100,htf:[{trend:d,closedAt:99}],cryptoRegime:{volRatio:1.2,efficiency:.4,slope:d*.9}};
 assert.match(btcSetupIssue(s),/akselerasi/);
 assert.equal(btcSetupIssue({...s,cryptoRegime:{...s.cryptoRegime,volRatio:1.8}}),null);
 assert.match(btcSetupIssue({...s,timeframe:'15m',risk:3.5}),/tiga ATR/);
 assert.match(btcSetupIssue({...s,timeframe:'15m',cryptoRegime:{...s.cryptoRegime,state:'range',slowSlope:-d}}),/EMA/);
 }
});
