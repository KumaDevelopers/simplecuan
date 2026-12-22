import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {totals,day} from '../lib/market-policy.mjs';
import {chartTotals} from '../lib/day21.mjs';
import {byId} from '../lib/instruments.mjs';
import {runEntries,midnight22} from '../server/entry-replay.mjs';
const book=JSON.parse(fs.readFileSync('server/entry-review.json'));
for(const id of Object.keys(book))test(id+' entry replay uses only simulated rows and matches chart pips',()=>{
 for(const key of ['old','new']){
 const list=book[id][key];
 assert.ok(list.every(s=>s.market===id&&s.mode==='technical-replay'&&s.id.startsWith('review-')&&s.createdAt<=book[id].until&&(!s.resolvedAt||s.resolvedAt<=book[id].until)));
 if(key==='new')assert.ok(list.every(s=>s.version===(id==='BTCUSDT'?'4.6.57':'4.6.46')));
 const a=totals(list),b=chartTotals(list,byId[id]);
 for(const k of ['n','net','wr','profit','loss'])assert.equal(a[k],b[k]);
 if(id==='BTCUSDT')assert.equal(a.net,-119.3);
 else {assert.ok(list.every(s=>day(s.createdAt)==='2026-12-22'));assert.equal(a.net,key==='old'?125.2:176.3)}
 }
});
test('Gold has a new filled setup, and no candle after cutoff can generate a result',()=>{
 assert.ok(book.XAUUSD.new.some(s=>s.filledAt&&!book.XAUUSD.old.some(p=>p.entry===s.entry)));
 assert.deepEqual(runEntries('XAUUSD',{'5m':[{time:midnight22+300,end:midnight22+600,closed:true}]},midnight22+60),[]);
});
