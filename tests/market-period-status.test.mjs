import test from 'node:test';
import assert from 'node:assert/strict';
import {day} from '../lib/market-policy.mjs';
import {archiveBatch,combineStats,counters,eventDay,keepDetail,marketPeriodGroups,marketPeriodRows,midnight,periodRange} from '../lib/market-history.mjs';
import {marketRows} from '../lib/fx-market.mjs';
const today='2026-12-23', asOf=midnight(today)+16*3600+25*60;
const row=(id,status,createdAt,extra={})=>({id,market:'XAUUSD',timeframe:'15m',mode:'live',engine:'Golden',status,createdAt,...extra});
const rows=[
 row('carry','active',midnight('2026-12-20'),{filledAt:midnight('2026-12-21')}),
 row('active2','active',midnight(today)+60,{filledAt:midnight(today)+120}),
 row('active3','active',midnight(today)+180),
 row('pending1','pending',midnight('2026-12-22')),
 row('pending2','pending',midnight(today)+240),
 row('pending3','pending',midnight('2026-11-30')),
 row('tp','tp',midnight('2026-12-22'),{resolvedAt:midnight(today),pips:20}),
 row('sl','sl',midnight(today)+10,{resolvedAt:midnight(today)+300,pips:-10}),
 row('cancel','cancelled',midnight('2026-12-22'),{resolvedAt:midnight(today)+360}),
 row('expired','expired',midnight(today)+420),
 row('cancel-known','cancelled',midnight('2026-12-21'),{cancelledAt:midnight(today)+500}),
 row('gap','unresolved',midnight(today)+600,{resolvedAt:midnight(today)+700}),
 row('yesterday','cancelled',midnight('2026-12-22'),{resolvedAt:midnight(today)-1}),
 row('lastweek','tp',midnight('2026-12-19'),{resolvedAt:midnight('2026-12-20'),pips:5}),
 row('lastmonth','sl',midnight('2026-11-30')-60,{resolvedAt:midnight('2026-12-01')-1,pips:-2}),
];
const select=(mode,anchor=today,basis='resolvedAt')=>marketPeriodRows(rows,basis,periodRange(mode,anchor),asOf);
test('Daily outcome view includes the 3 active and 3 pending orders even across dates',()=>{
 const selected=select('day');
 const t=combineStats([counters(selected)]);
 assert.deepEqual([t.active,t.pending,t.cancel,t.missing,t.n,t.wr,t.net],[3,3,3,1,2,50,10]);
 assert.deepEqual(marketPeriodGroups(selected).map(g=>g.length),[6,2,3,1]);
 assert.equal(day(asOf),today);
 assert.deepEqual(select('day','2026-12-22').map(s=>s.id),['yesterday']);
});
test('Week, month and all use the same dates and preserve all terminal statuses',()=>{
 for(const [period,count,closed,cancel] of [['week',13,2,4],['month',14,3,4],['all',15,4,4]]){
  const selected=select(period);
  const t=counters(selected);
  assert.deepEqual([selected.length,t.active,t.pending,t.n,t.cancel],[count,3,3,closed,cancel]);
 }
 assert.deepEqual(select('month','2026-11-30').map(s=>s.id),['lastmonth']);
 const ids=rows.map(s=>s.id);
 assert.equal(new Set(ids).size,ids.length);
});
test('Release and activation modes remain meaningful; pending never implies a fill',()=>{
 assert.deepEqual(select('day',today,'createdAt').map(s=>s.id),['active2','active3','pending2','sl','expired','gap']);
 assert.deepEqual(select('day',today,'filledAt').map(s=>s.id),['active2']);
 assert.equal(eventDay(rows[0],'resolvedAt',asOf),today);
 assert.equal(eventDay(rows[0],'filledAt',asOf),'2026-12-21');
 assert.equal(eventDay(rows[0],'resolvedAt'),'');
});
test('Cancellation fallback and archive agree; older archive counters remain compatible',()=>{
 const cancel=rows.find(s=>s.id==='cancel-known');
 const expired=rows.find(s=>s.id==='expired');
 assert.equal(keepDetail(cancel,midnight(today)),true);
 const archived=archiveBatch([], [cancel,expired,rows[0]], null,'2026-12-24');
 const resolved=archived.filter(s=>s.basis==='resolvedAt');
 assert.equal(resolved.length,1);
 assert.equal(resolved[0].date,today);
 assert.equal(resolved[0].cancel,2);
 assert.equal(resolved[0].n,0);
 assert.equal(archived.some(s=>s.basis==='filledAt'),false);
 assert.deepEqual([combineStats([{n:2,wins:1,cancel:1}]).active,combineStats([{n:2,wins:1,cancel:1}]).pending],[0,0]);
});
test('Pair, timeframe and LIVE/SIM filtering precede calendar grouping',()=>{
 const sims=[...rows,row('sim','cancelled',midnight(today),{mode:'technical-replay',market:'BTCUSDT',timeframe:'30m',resolvedAt:asOf})];
 const match=s=>s.market==='BTCUSDT'&&s.timeframe==='30m';
 const selected=source=>marketPeriodRows(marketRows(sims,null,source).filter(match),'resolvedAt',periodRange('day',today),asOf);
 assert.deepEqual(selected('live'),[]);
 assert.deepEqual(selected('technical-replay').map(s=>s.id),['sim']);
});
