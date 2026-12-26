import test from 'node:test';
import assert from 'node:assert/strict';
import {notices} from '../lib/market-events.mjs';
import {firstTime,seasonRows} from '../lib/market-december.mjs';
import {forecast} from '../lib/market-outlook.mjs';
import {combineStats,counters,periodRange,marketPeriodRows} from '../lib/market-history.mjs';
import {cryptoPips} from '../lib/crypto-units.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import {deeperLimitOffset} from '../lib/golden-deeper-limit.mjs';
const now=firstTime+15*86400;
const signal={market:'XAUUSD',id:'g',mode:'live',timeframe:'1h',side:'buy',engine:'Golden',entry:100,sl:90,tp:125,status:'active',filledAt:now-10,createdAt:firstTime};
test('recent activation only, distinct result keys, no replay or pending noise',()=>{
 const events=s=>notices([s],[],now);
 for(const patch of [{mode:'technical-replay'},{status:'pending'},{status:'cancelled'},{filledAt:now-301},{filledAt:now+20},{directionHeld:true}]){
 assert.deepEqual(events({...signal,...patch}),{golden:[],hasil:[]});
 }
 assert.equal(events(signal).golden[0].id,'active:g');
 for(const [status,pips,label] of [['tp',10,'TP'],['sl',-10,'SL'],['cut',3,'Cut profit'],['cut',-2,'Cut loss']]){
 const e=events({...signal,status,pips,resolvedAt:now});
 assert.equal(e.golden.length,0);assert.equal(e.hasil[0].id,'closed:g');assert.ok(e.hasil[0].title.includes(label));
 }
});
test('WIB boundary, duplicate setup, weighted WR and December equality',()=>{
 const win={...signal,status:'tp',resolvedAt:now,pips:10};
 const rows=seasonRows([{...win,createdAt:firstTime-1,id:'nov',pips:-868.2},{...win,mode:'technical-replay'},win,{...win,id:'b',pips:-3,status:'sl'},{...win,id:'c',mode:'technical-replay'},{...signal,id:'open'}]);
 const stats=combineStats([counters(rows)]);
 assert.equal(stats.n,3);assert.equal(stats.wr,66.7);assert.equal(stats.net,17);
 assert.deepEqual(counters(rows),counters(marketPeriodRows(rows,'resolvedAt',periodRange('month','2026-12-26'),now)));
});
test('standalone forecasts use closed candles, directional macro and stable update IDs',()=>{
 const bars=Array.from({length:21},(_,i)=>({closed:true,high:101+i,low:99+i,close:100+i,end:now-(20-i)*86400}));
 const macro={status:'ready',fresh:true,assetBias:1,eventIds:['a']};
 const run=(q=120,m=macro)=>forecast('XAUUSD',bars,bars,q,m,null,now);
 assert.equal(run().day,121.6);assert.equal(run().week,122);
 assert.equal(run().id,run(119.9).id);
 assert.notEqual(run().id,run(120,{...macro,eventIds:['b']}).id);
 assert.equal(run(120,{...macro,blocked:true}),undefined);
 assert.equal(run(120,{...macro,assetBias:-1}),undefined);
 assert.equal(run(123),undefined);
 assert.equal(forecast('XAUUSD',bars,[],120,macro,null,now),undefined);
});
test('all crypto pairs use their own native pip unit',()=>{
 for(const [id,p] of Object.entries(cryptoPips)){
 assert.ok(Math.abs(deeperLimitOffset(id)-20*p)<1e-8);
 assert.equal(goldenRealizedAmount({...signal,entry:100*p,exit:110*p,status:'tp'},byId[id]).value,10);
 }
});
import {belowTarget,selectionIssue,fxIssue} from '../lib/market-selection.mjs';
test('monthly gate ignores later outcomes and duplicate IDs',()=>{
 const rows=Array.from({length:10},(_,i)=>({...signal,id:String(i),status:i<7?'tp':'sl',pips:i<7?1:-1,resolvedAt:now-1}));
 assert.equal(belowTarget(rows,now),false);
 assert.equal(belowTarget(rows,now-1),true);
 assert.equal(belowTarget([...rows.slice(0,6),...rows.slice(7),rows[9]],now),false);
 assert.equal(belowTarget([...rows.slice(0,5),...rows.slice(7)],now),true);
});
test('pair-specific checks react to volume, fees and H4 context',()=>{
 const s={...signal,market:'ETHUSDT',atr:5,cryptoRegime:{volRatio:.85},costs:{spread:1,commission:1,slippage:0}};
 assert.equal(selectionIssue(s),undefined);
 assert.match(selectionIssue({...s,market:'DOGEUSDT'}),/Volume/);
 assert.match(selectionIssue({...s,sl:98}),/target/);
 assert.match(fxIssue({...s,market:'USDJPY'},{'1h':[{open:0,close:2}]}),/H4/);
});
