import test from 'node:test';
import assert from 'node:assert/strict';
import {rebuildGoldDay,withGoldDay} from '../lib/golden-session-archive.mjs';
const end=Date.UTC(2026,11,14,22)/1000;
const item={market:'XAUUSD',mode:'technical-replay',status:'sl',r:-1,id:'old',createdAt:end-36000,resolvedAt:end-35000,timeframe:'5m'};
const report={evaluatedAt:end,signals:[item,{...item,id:'older',resolvedAt:end-120000,createdAt:end-121000},
 {...item,id:'active',resolvedAt:null,status:'active',r:null}]};
const archive={asOf:end,day:'2026-12-14',signals:[{...item,id:'loss'},{...item,id:'win',status:'tp',r:1}]};
test('replace entire SIM outcome day only, no duplicate or mutation of the running book',()=>{
 const reset=withGoldDay(report,archive);
 assert.deepEqual(reset.signals.map(s=>s.id),['older','active','loss','win']);
 assert.equal(reset.daily.days[archive.day].outcomes.winRate,50);
 assert.deepEqual(withGoldDay(reset,archive).signals,reset.signals);
 assert.equal(report.signals[0].id,'old');
 assert.equal(withGoldDay(report,{...archive,asOf:end+5}),report);
});
test('reject imported results, wrong feed, missing and future candles',()=>{
 const costs={spread:.3,commission:.1,slippage:.1};
 const raw={market:'XAUUSD',format:'gold-session-1',source:'test',costs,asOf:end,signals:archive.signals};
 for(const bad of [raw,{...raw,source:'other'},{...raw,market:'BTCUSDT'},{...raw,asOf:end+60},{...raw,costs:{...costs,spread:1}}])
   assert.throws(()=>rebuildGoldDay(bad,'test',costs,end));
});
