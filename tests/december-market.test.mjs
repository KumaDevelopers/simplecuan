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
test('quarterly forecasts use closed weekly candles and ordered targets',()=>{
 const bars=Array.from({length:40},(_,i)=>({closed:true,close:100+i+(i%2),high:102+i,low:98+i,end:now-(39-i)*604800}));
 const t=forecast('XAUUSD',[],bars,139,null,null,now);
 assert.deepEqual(t.quarters.map(q=>q.label),['Q1 2027','Q2 2027','Q3 2027','Q4 2027']);
 assert.equal(t.direction,'Naik');
 for(const q of t.quarters)assert.ok(q.low<q.target&&q.target<q.high);
 assert.ok(t.quarters[3].target>t.quarters[0].target);
 assert.equal(forecast('XAUUSD',[],bars,200,null,null,now).id,t.id);
 assert.equal(forecast('XAUUSD',[],bars.slice(0,20),120,null,null,now),undefined);
 assert.equal(forecast('BNBUSDT',[],bars,120,null,null,now),undefined);
});
test('pair rules are forward-only and removed pairs stay hidden',()=>{
 assert.equal(seasonRows([{...signal,market:'BNBUSDT'},{...signal,id:'d',market:'DOGEUSDT'}]).length,0);
 assert.ok(pairRulesFrom>firstTime);
 const s={side:'buy',timeframe:'15m',htf:[{trend:1}],cryptoRegime:{volRatio:1.4,efficiency:.3},entry:100,tp:110,costs:{spread:1,commission:1},riskWithCosts:5,limitOffset:{}};
 for(const rule of Object.values(pairRules))assert.equal(rule.issue(s),undefined);
 assert.match(pairRules.ETHUSDT.issue({...s,htf:[{trend:0}]}),/ETH/);
 assert.match(pairRules.SOLUSDT.issue({...s,cryptoRegime:{volRatio:1,efficiency:.3}}),/volume/);
 assert.match(pairRules.XRPUSDT.issue({...s,timeframe:'5m'}),/M15/);
 assert.match(pairRules.XRPUSDT.issue({...s,htf:[{trend:-1}]}),/XRP/);
 assert.equal(scaleTarget(s,1.5,2).tp,115);
 for(const rule of Object.values(pairRules))assert.equal(rule.protect,false);
});
test('all crypto pairs use their own native pip unit',()=>{
 for(const [id,p] of Object.entries(cryptoPips)){
 assert.ok(Math.abs(deeperLimitOffset(id)-20*p)<1e-8);
 assert.equal(goldenRealizedAmount({...signal,entry:100*p,exit:110*p,status:'tp'},byId[id]).value,10);
 }
});
import {pairRules,pairRulesFrom,scaleTarget} from '../lib/pair-rules.mjs';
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
 assert.match(selectionIssue({...s,market:'ADAUSDT'}),/Volume/);
 assert.match(selectionIssue({...s,sl:98}),/target/);
 assert.match(fxIssue({...s,market:'USDJPY'},{'1h':[{open:0,close:2}]}),/H4/);
});
