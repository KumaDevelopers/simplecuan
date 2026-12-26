import test from 'node:test';
import assert from 'node:assert/strict';
import {notices} from '../lib/market-events.mjs';
import {firstTime,seasonRows} from '../lib/market-december.mjs';
import {outlook} from '../lib/market-outlook.mjs';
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
test('both engines require a live position and matching macro plus daily and weekly momentum',()=>{
 const bars=Array.from({length:8},(_,i)=>({closed:true,high:110+i,low:92+i,close:97+i,end:now-(7-i)*86400}));
 const macro={fresh:true,assetBias:1};
 for(const s of [signal,{...signal,engine:'Premium',market:'EURUSD'}]){
 assert.equal(outlook(s,bars,bars,105,macro,now).target,117);
 assert.equal(outlook(s,bars,bars,105,{...macro,assetBias:-1},now),undefined);
 assert.equal(outlook(s,bars,[],105,macro,now),undefined);
 assert.equal(outlook({...s,status:'pending'},bars,bars,105,macro,now),undefined);
 assert.equal(outlook({...s,side:'sell',tp:80,sl:120},bars.slice().reverse(),bars.slice().reverse(),105,{...macro,assetBias:-1},now)?.direction,undefined);
 }
});
test('all crypto pairs use their own native pip unit',()=>{
 for(const [id,p] of Object.entries(cryptoPips)){
 assert.ok(Math.abs(deeperLimitOffset(id)-20*p)<1e-8);
 assert.equal(goldenRealizedAmount({...signal,entry:100*p,exit:110*p,status:'tp'},byId[id]).value,10);
 }
});
