import {test} from 'node:test';
import assert from 'node:assert/strict';
import {xauEntryIssue as issue,xauEntryVersion,xauStart} from '../lib/xau-entry-475.mjs';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';
import {compatibleCheckpoint} from '../server/golden-shared.mjs';
import {symbols} from '../server/premium.mjs';
const h={timeframe:'1h',trend:1,structureSide:1,efficiency:.3,closedAt:100,status:'confirmed'};
const setup={market:'XAUUSD',side:'buy',score:92,createdAt:110,timeframe:'15m',htf:[h]};
test('Gold entry checks use only published evidence',()=>{
 assert.equal(issue(setup),null);
 assert.equal(issue({...setup,status:'sl',r:-1,exit:0}),null);
 assert.ok(issue({...setup,score:91}));
 assert.equal(issue({...setup,timeframe:'5m',score:90}),null);
 assert.ok(issue({...setup,createdAt:99}));
 assert.equal(issue({...setup,market:'BTCUSDT',score:0}),null);
});
test('swing structure and countertrend',()=>{
 assert.ok(issue({...setup,timeframe:'1h',side:'sell'}));
 assert.ok(issue({...setup,side:'sell',htf:[h,{...h,timeframe:'4h'}]}));
 assert.equal(issue({...setup,timeframe:'1h'}),null);
});
test('weak direction requires confirmation',()=>{
 const weak={...setup,htf:[{...h,efficiency:.1}]};
 assert.ok(issue(weak));assert.ok(issue({...weak,priceAction:{body:-.5}}));
 assert.equal(issue({...weak,priceAction:{body:.30}}),null);
});
test('legacy checkpoint and other markets',()=>{
 assert.equal(goldenStrategyVersion('XAUUSD',xauStart-1),'4.6.46');
 assert.equal(goldenStrategyVersion('XAUUSD',xauStart),xauEntryVersion);
 assert.ok(compatibleCheckpoint('XAUUSD','4.6.46'));
 assert.ok(compatibleCheckpoint('XAUUSD',xauEntryVersion));
 assert.equal(symbols.length,6);assert.ok(!symbols.includes('NZDUSD'));
});
