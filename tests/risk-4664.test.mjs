import test from 'node:test';
import assert from 'node:assert/strict';
import {entry4664,trail4664,afterExit4664} from '../lib/risk-4664.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {nonGoldTrailingPlan} from '../lib/golden-nongold-protection.mjs';
import {advanceGoldenSignal,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
const x={id:'x',market:'XAUUSD',side:'buy',entry:100,tp:110,sl:95,filledAt:0,fillObservedAt:0,tick:.01,profitProtection:true,status:'active',mode:'technical-replay',timeframe:'5m',lastEvaluatedAt:0,createdAt:0,version:'4.6.64',closeTrail4664:true,costs:{spread:.3,commission:.1,slippage:.1}};
const bar=(time,close=106)=>({time,end:time+300,closed:true,open:105,low:103,high:109.8,close});
test('BTC intraday waits for 60%, retaining old threshold for open positions',()=>{
 const b={...x,market:'BTCUSDT',method:'btc-intraday',timeframe:'15m'};
 assert.equal(nonGoldTrailingPlan(b,1).arm,.45);
 assert.equal(nonGoldTrailingPlan({...b,adaptive4664:true},1).arm,.60);
 assert.ok(supportsGoldenSignalVersion('4.6.64')&&supportsGoldenSignalVersion('4.6.57')&&supportsGoldenSignalVersion('4.6.46'));
});
test('wick alone does not move XAU stop; SL has priority over ambiguous TP',()=>{
 const a=advanceGoldenSignal(x,bar(0));assert.equal(a.trailingStop,undefined);
 assert.equal(advanceGoldenSignal(x,{...bar(0),low:94,high:111}).status,'sl');
 const b=advanceGoldenSignal(a,bar(300,109));assert.ok(b.trailingStop.price>100);
 assert.equal(advanceGoldenSignal(b,{...bar(600),low:101}).status,'cut');
});
test('swing stop never loosens and sell side is symmetric',()=>{
 const s={...x,side:'sell',sl:105,tp:90};
 const a=trail4664(s,{...bar(0),close:91,high:99,low:90.1},0,300,105);
 assert.ok(a.trailingStop.price<100);
 assert.equal(trail4664(a,{...bar(300),close:97},300,600,a.trailingStop.price).trailingStop.price,a.trailingStop.price);
});
test('fee parity for all outcomes, including flat and no double slippage',()=>{
 for(const status of ['tp','cut','sl']){
  assert.equal(goldenRealizedAmount({...x,exit:100,status},{id:x.market}).value,-4);
  assert.equal(goldenRealizedAmount({...x,exit:94.9,status},{id:x.market}).value,-55);
  assert.equal(goldenRealizedAmount({...x,side:'sell',entry:45541.05,exit:45908.23821,status,costs:{spread:6.8311575,commission:91.0821,slippage:9.10821}},{id:'BTCUSDT'}).value,-46.5);
 }
});
test('post-exit missing bars are unknown and cannot change SL',()=>{
 const s={...x,status:'sl',resolvedAt:300};
 const m=new Map(Array.from({length:12},(_,i)=>[(i+1)*300,bar((i+1)*300)]));
 assert.equal(afterExit4664(s,m,3900),false);m.get(300).high=111;
 assert.equal(afterExit4664(s,m,3900),true);m.delete(600);assert.equal(afterExit4664(s,m,3900),null);assert.equal(s.status,'sl');
});
test('extended setup without rejection or pullback is filtered',()=>{
 assert.ok(entry4664({...x,atr:1,entry:106},[bar(0),bar(300),bar(600),{...bar(900),open:108}],3,false));
});
