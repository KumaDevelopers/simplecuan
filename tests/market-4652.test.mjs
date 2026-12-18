import test from 'node:test';
import assert from 'node:assert/strict';
import {btcSetupIssue} from '../lib/btc-setup-quality.mjs';
import {selectReplay,resumePremiumHistory,premiumHistoryStart} from '../server/premium-history.mjs';
import {supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
test('BTC rejects weak unconfirmed momentum without looking ahead',()=>{
 assert.ok(supportsGoldenSignalVersion('4.6.51'));
 for(const d of [-1,1]){
 const s={market:'BTCUSDT',timeframe:'15m',side:d===1?'buy':'sell',sourceClosedAt:100,entry:100,sl:100-d,atr:1,cryptoRegime:{efficiency:.25,volRatio:1},htf:[{trend:d,closedAt:101}]};
 assert.ok(btcSetupIssue(s));
 assert.equal(btcSetupIssue({...s,sourceClosedAt:101}),null);
 assert.equal(btcSetupIssue({...s,market:'XAUUSD'}),null);
 }
});
test('Forex daily quotas independent, no concurrent duplicate and at most three per slot',()=>{
 const rows=Array.from({length:4},(_,i)=>['EURUSD','USDJPY','GBPUSD','AUDUSD'].map(market=>({id:market+i,market,score:80,createdAt:premiumHistoryStart+i*14400,resolvedAt:premiumHistoryStart+i*14400+900}))).flat();
 const selected=selectReplay(rows);
 assert.equal(selected.length,10);
 assert.equal(selected.filter(x=>x.market==='EURUSD').length,3);
 assert.equal(selectReplay(rows.map(x=>({...x,resolvedAt:null}))).length,4);
});
test('old completed checkpoint does not skip new replay',async()=>{
 const next=await resumePremiumHistory({rows:[],backfill:{done:true}},premiumHistoryStart+12*86400,async()=>[]);
 assert.equal(next.backfill.start,premiumHistoryStart);
 assert.equal(next.backfill.done,false);
});
test('Archived Forex is entirely SIM, includes losses and expires, and respects daily caps',async()=>{
 const {default:archive}=await import('../server/premium-dec-replay.json',{with:{type:'json'}});
 const counts=new Map();
 for(const s of archive){
  const key=s.market+Math.floor((s.createdAt+25200)/86400);
  counts.set(key,(counts.get(key)??0)+1);
  assert.equal(s.mode,'technical-replay');
  assert.ok(s.createdAt>=premiumHistoryStart&&s.resolvedAt<=premiumHistoryStart+8*86400);
 }
 assert.ok(Math.max(...counts.values())<=3);
 assert.ok(archive.some(s=>s.status==='sl')&&archive.some(s=>s.status==='expired'));
});
