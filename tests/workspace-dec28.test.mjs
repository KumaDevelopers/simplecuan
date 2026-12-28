import test from 'node:test';
import assert from 'node:assert/strict';
import {goldDailyFills,goldFibRetest} from '../lib/gold-reclaim.mjs';
import {notices} from '../lib/market-events.mjs';
import {reconcile} from '../lib/workspace-alerts.mjs';
import {MAX_ACTIVE,MAX_SAVED} from '../lib/indicators.mjs';
import {activateScriptConfig} from '../lib/indicator-activation.mjs';
const now=Date.parse('2026-12-28T00:01:00+07:00')/1000;
const signal={market:'XAUUSD',timeframe:'5m',mode:'live',createdAt:now-90,filledAt:now-1,status:'active',side:'buy',id:'a'};
test('first active alert, read, one new SIM, no pending or blocked',()=>{
 const feed=rows=>notices(rows,[],now,true).golden;
 const a=feed([signal]);
 const first=reconcile(null,a,false,true);
 assert.deepEqual(first.fresh,['active:a']);
 const read=reconcile(first.state,a,true,true);
 assert.deepEqual(read.state.unread,[]);
 const next=feed([signal,{...signal,mode:'technical-replay',id:'b'},{...signal,status:'pending'}]);
 assert.deepEqual(reconcile(read.state,next,false,true).state.unread,['sim:b']);
 assert.equal(notices([signal],['XAUUSD'],now,true).golden.length,0);
});
test('five visible, existing script can run again',()=>{
 assert.equal(MAX_SAVED,10);assert.equal(MAX_ACTIVE,5);
 const list=Array.from({length:5},(_,i)=>({kind:String(i),uid:String(i),visible:true}));
 assert.equal(activateScriptConfig(list,{kind:'6'},MAX_ACTIVE).accepted,false);
 assert.equal(activateScriptConfig(list,list[0],MAX_ACTIVE).accepted,true);
});
test('WIB fill count excludes future, pending and duplicate fills',()=>{
 assert.equal(goldDailyFills([signal,signal,{...signal,id:'b',filledAt:now-61},{...signal,id:'c',status:'pending'},{...signal,id:'d',filledAt:now+1}],now),1);
});
for(const d of [1,-1])test('M5 closed retracement '+d,()=>{
 const bars=Array.from({length:55},(_,i)=>{
 const [o,h,l,c]=i===54?[101,101.6,100.7,101.5]:i<51?[100.2,101,100,100.8]:[101,102,100.9,101.8];
 return {open:d*o,close:d*c,high:d>0?h:-l,low:d>0?l:-h,time:i*300,end:i*300+300,closed:true};
 });
 const f=bars.map(()=>({trend:d,fast:d*100.8,atr:1}));
 assert.equal(goldFibRetest(bars,f,54)[0].priceAction.level,d*100.76);
 bars[54].closed=false;assert.deepEqual(goldFibRetest(bars,f,54),[]);
});
