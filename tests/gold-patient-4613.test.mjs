import test from 'node:test';
import assert from 'node:assert/strict';
import {deferGoldLoss} from '../lib/golden-gold-extra.mjs';
import {advanceGoldenSignal as step,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const base={market:'XAUUSD',version:GOLDEN_VERSION,side:'sell',status:'pending',timeframe:'5m',
 executionTimeframe:'1m',mode:'live',createdAt:3000,lastEvaluatedAt:3000,expiresAt:7200,
 tick:.01,atr:5,entry:3677.1,entryLow:3677.1,entryHigh:3677.1,sl:3686.15,tp:3662.37,
 costs:{spread:.14,commission:0,slippage:.26},goldAdaptiveDirection:true,
 limitOffset:{policy:'fixed-deeper-limit-v461',priceOffset:3,pips:30,baseEntry:3674.1}};
const sell=base;
const bar=(time,close,seconds=60,side='buy')=>({time,end:time+seconds,open:close,low:close,high:close,close,closed:true,
 goldM5Dominance:{at:time+seconds,timeframe:seconds===60?'1m':'5m',side}});
const active={...sell,status:'active',filledAt:2940,fillObservedAt:3000};
test('Gold keeps original 30 pip limit, exact touch and one-minute reversal',()=>{
 const waiting=step(sell,bar(3000,3677.09,60,'sell'));
 assert.equal(waiting.status,'pending');
 const filled=step(waiting,bar(3060,3677.1,60,'sell'));
 assert.equal(filled.status,'active');
 const held=step(filled,bar(3120,3680.28));
 assert.equal(held.status,'active');
 assert.equal(held.lossDeferredAt,3180);
 assert.equal(step(held,bar(3180,3686.15)).status,'sl');
});
test('BUY also waits, BTC unaffected, stale pressure cannot authorize a loss',()=>{
 const buy={...active,side:'buy',sl:3668,tp:3690};
 assert.equal(step(buy,bar(3000,3674,60,'sell')).status,'active');
 assert.equal(deferGoldLoss({...active,market:'BTCUSDT'},-1,3060),false);
 assert.equal(deferGoldLoss({...active,goldPressure:{count:2,at:3600}},-1,3660),true);
});
test('two consecutive M5 boundaries required for directional loss but profits may close immediately',()=>{
 const first=step(active,bar(3000,3681,300));
 assert.equal(first.status,'active');
 assert.equal(step(first,bar(3300,3681,300)).status,'cut');
 const recovery=step(first,bar(3300,3677.2,300));
 assert.equal(step(recovery,bar(3600,3681,300)).status,'active');
 assert.equal(step(active,bar(3000,3675)).status,'cut');
 assert.equal(step(active,bar(3000,3662)).status,'tp');
});
