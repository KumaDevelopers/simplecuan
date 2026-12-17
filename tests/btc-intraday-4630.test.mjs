import test from 'node:test';
import assert from 'node:assert/strict';
import {btcDayFills,btcIntraday} from '../lib/golden-btc-flex.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
import {goldenStrategyVersion,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';

test('BTC daily fills use WIB, unique actual fills, no pending orders or future data',()=>{
 const start=Date.parse('2026-12-14T00:00:00+07:00')/1000;
 const s={market:'BTCUSDT',id:'a',status:'tp',filledAt:start};
 const rows=[s,s,{...s,id:'b',filledAt:start-1},{...s,id:'c',filledAt:start+10},{...s,id:'d',status:'pending'},{...s,id:'e',market:'XAUUSD'}];
 assert.equal(btcDayFills(rows,start),1);
 assert.equal(btcDayFills(rows,start+10),2);
 assert.equal(btcDayFills(rows,start+86400),0);
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.41');
 assert.equal(goldenStrategyVersion('BTCUSDT'),'4.6.31');
 assert.ok(supportsGoldenSignalVersion('4.6.25'));
});
test('BTC labels show both dates when a position crosses midnight',()=>{
 const filledAt=Date.parse('2026-12-14T22:00:00+07:00')/1000;
 const s={market:'BTCUSDT',mode:'technical-replay',timeframe:'1h',side:'sell',entry:47000,tp:46000,sl:47500,exit:46000,r:1.4,status:'tp',createdAt:filledAt,filledAt,resolvedAt:filledAt+27300};
 const label=goldenResultLabel(s,{id:s.market,category:'Crypto',precision:2});
 // This fixture publishes and fills at the same time. Both supported labels must show that exact date.
 assert.match(label,/(?:Aktif|Terbit) 14\/12\/2026 22:00 WIB/);
 assert.match(label,/Selesai 15\/12\/2026 05:35 WIB/);
});
test('BTC intraday rejects shocks and missing volume',()=>{
 for(const r of [null,{shock:true,volRatio:2},{shock:false,volRatio:null}])assert.deepEqual(btcIntraday([],[],55,r),[]);
});
