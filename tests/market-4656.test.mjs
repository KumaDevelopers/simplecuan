import test from 'node:test';
import assert from 'node:assert/strict';
import {withForexArchive} from '../server/forex-archive.mjs';
import {todayHighImpactNews} from '../lib/high-impact-news.mjs';
import {totals} from '../lib/market-policy.mjs';
import {midnight} from '../lib/market-history.mjs';
const now=midnight('2026-12-19');
test('3/9 snapshot immediately exposes 17 recalculated SIM orders, preserving LIVE and Golden',()=>{
 const old={market:'GBPUSD',mode:'live',status:'pending',createdAt:now-7200};
 const btc={market:'BTCUSDT',mode:'technical-replay',createdAt:now-900};
 const feed={rows:[old,btc,{...old,mode:'technical-replay'}],backfill:{checked:3,total:9}};
 const a=withForexArchive(feed,now);
 assert.deepEqual(a.forexArchive,{count:17,pairs:9});
 assert.deepEqual(a.rows.slice(0,2),[old,btc]);
 assert.equal(a.rows.length,19);
 assert.deepEqual(withForexArchive(a,now),a);
 assert.equal(totals(a.rows).n,13);
 assert.equal(a.rows.filter(s=>s.status==='expired').length,4);
 assert.equal(withForexArchive(feed,now-1),feed);
 assert.equal(withForexArchive(feed,now+120*86400),feed);
 assert.equal(feed.rows.length,3);
});
test('Admin accepts high impact exact releases for CAD EUR USD only within WIB day',()=>{
 const events=['CAD','USD','EUR','JPY','AUD'].map((currency,i)=>({currency,importance:i===3?2:3,scheduledAt:now+i,timePrecision:i===4?'tentative':'exact'}));
 assert.deepEqual(todayHighImpactNews({provider:'biquote',events},now*1000).map(e=>e.currency),['CAD','USD','EUR']);
});
