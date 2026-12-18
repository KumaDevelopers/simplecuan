import test from 'node:test';
import assert from 'node:assert/strict';
import {detailStart,midnight,periodRange,movePeriod,counters,combineStats,archiveBatch,keepDetail,inRange} from '../lib/market-history.mjs';
import {day} from '../lib/market-policy.mjs';
const start=midnight('2026-09-18');
const record=(id,pips,status,ts=start-1)=>({id,market:'BTCUSDT',timeframe:'5m',pips,status,r:Math.sign(pips),entry:44500,sl:44800,tp:44000,
 createdAt:ts-86400,filledAt:ts-60,resolvedAt:ts});
const older=[record('a',40,'tp'),record('b',-20,'sl'),record('c',16,'cut'),record('d',-9,'cut')];
test('Rolling three calendar months clamp month ends and honor midnight WIB',()=>{
 assert.equal(detailStart(midnight('2026-12-18')),'2026-09-18');
 assert.equal(detailStart(midnight('2026-12-18')-1),'2026-09-17');
 assert.equal(detailStart(midnight('2024-05-31')),'2024-02-29');
 assert.equal(detailStart(midnight('2027-01-31')),'2026-10-31');
 assert.equal(day(start-1),'2026-09-17');
 assert.equal(keepDetail(record('at',1,'tp',start),start),true);
 assert.equal(keepDetail(older[0],start),false);
 assert.equal(keepDetail({...older[0],status:'active'},start),true);
});
test('Senin–Minggu across years, month navigation, date selection',()=>{
 assert.deepEqual(periodRange('week','2027-01-03'),['2026-12-28','2027-01-03']);
 assert.deepEqual(periodRange('week','2026-09-01'),['2026-08-31','2026-09-06']);
 assert.deepEqual(periodRange('month','2024-02-19'),['2024-02-01','2024-02-29']);
 assert.equal(movePeriod('month','2026-12-31',1),'2027-01-01');
 assert.equal(movePeriod('week','2027-01-04',-1),'2026-12-28');
 assert.equal(inRange('2026-09-18',periodRange('day','2026-09-17')),false);
});
test('Expiry keeps only aggregate counts and pips, once per date basis',()=>{
 const recent=record('new',12,'tp',start);
 const groups=archiveBatch(older,[...older,recent],null,'2026-09-18');
 assert.equal(groups.length,3);
 for(const g of groups){
  assert.equal(g.n,4);assert.equal(g.wins,2);
  assert.deepEqual([g.tp,g.sl,g.cp,g.cl,g.profit,g.loss,g.slPips],[1,1,1,1,56,-29,-20]);
  for(const k of ['id','entry','side','score','resolvedAt','createdAt'])assert.equal(k in g,false);
 }
 assert.equal(groups.find(g=>g.basis==='createdAt').date,'2026-09-16');
 assert.equal(groups.find(g=>g.basis==='resolvedAt').date,'2026-09-17');
 assert.deepEqual(archiveBatch(older,older,'2026-09-18','2026-09-18'),[]);
 assert.deepEqual(archiveBatch(older,older,'2026-09-18','2026-09-19'),[]);
 const t=combineStats([groups[0],counters([recent])]);
 assert.equal(t.wr,60);assert.equal(t.net,39);assert.equal(t.n,5);
});
test('Archive distinguishes pair, TF, missing fills, cancels and gaps',()=>{
 const alt={...older[0],id:'y',market:'EURUSD',timeframe:'15m'};
 const cancel={...record('z',0,'expired'),filledAt:null};
 const gap={...cancel,id:'gap',status:'unresolved'};
 const groups=archiveBatch([alt,cancel,gap,...older],[],null,'2026-09-18');
 const closed=groups.filter(g=>g.basis==='resolvedAt');
 assert.equal(closed.length,2);
 const btc=combineStats(closed.filter(g=>g.market==='BTCUSDT'));
 assert.equal(btc.cancel,1);assert.equal(btc.missing,1);assert.equal(btc.wr,50);
 assert.equal(combineStats(groups.filter(g=>g.basis==='filledAt')).cancel,0);
 assert.equal(combineStats(closed.filter(g=>g.timeframe==='15m')).wr,100);
 assert.equal(combineStats([]).wr,null);
});
