import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cacheUntil,pollDelay} from '../lib/sentiment-timing.mjs';
test('Cache mengikuti penutupan candle dan lebih lama saat pasar tutup',()=>{
 const now=100000;
 assert.equal(cacheUntil({end:now-10,stale:false},300,now),now+293);
 assert.equal(cacheUntil({end:now-200,stale:true},60,now),now+60);
 assert.equal(cacheUntil({end:now-86400,stale:true},60,now),now+300);
 assert.equal(cacheUntil(null,60,now),now+60);
});
test('Polling minimal 60 detik aktif dan 5 menit di latar belakang',()=>{
 assert.equal(pollDelay(true,12),60);assert.equal(pollDelay(true,900),300);
 assert.equal(pollDelay(true),60);assert.equal(pollDelay(false,12),300);
});
test('Route Sentimen tidak memuat engine Golden',()=>{
 for(const file of ['app/api/sentiment/route.ts','server/market-feed.mjs'])
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/golden-shared|golden-engine/);
});
