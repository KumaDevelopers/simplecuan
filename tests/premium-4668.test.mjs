import {test} from 'node:test';
import assert from 'node:assert/strict';
import {premium67,premium68,advance} from '../server/premium.mjs';
const t=Date.parse('2026-10-07T08:00Z')/1000;
const raw={id:'fx55-EURUSD-1',market:'EURUSD',orderType:'stop',side:'buy',sourceClosedAt:Date.parse('2026-10-07T06:00Z')/1000,entry:1.1,sl:1.098,score:75,reasons:[],status:'pending',validFrom:t,expiresAt:t+7200};
const bars14=Array.from({length:14},()=>({open:1.1,close:1.1001}));
const signal=premium68(raw,bars14);
const bar=(i,open,high,low,close)=>({time:t+i*3600,end:t+(i+1)*3600,open,high,low,close,closed:true});
test('4.6.68 flips side and swaps TP and SL of 4.6.67',()=>{
 const old=premium67(raw,bars14);
 assert.equal(signal.side,'sell');assert.equal(signal.orderType,'limit');
 assert.equal(signal.entry,old.entry);assert.equal(signal.tp,old.sl);assert.equal(signal.sl,old.tp);
});
test('limit waits for price, then SL, TP and early exit follow the new side',()=>{
 assert.equal(advance(signal,[bar(0,1.099,1.0995,1.0988,1.099)]).status,'pending');
 assert.equal(advance(signal,[bar(0,1.0995,1.103,1.097,1.1)]).status,'sl'); // both levels: SL first
 assert.equal(advance(signal,[bar(0,1.0995,1.1005,1.097,1.099)]).status,'active'); // no TP on fill candle
 const fill=bar(0,1.0995,1.1005,1.0994,1.1);
 assert.equal(advance(signal,[fill,bar(1,1.1,1.1001,1.0979,1.0981)]).status,'tp');
 const cut=advance(signal,[fill,bar(1,1.1,1.1001,1.099,1.0991)]);
 assert.equal(cut.status,'cut');assert.ok(cut.pips>0);
 assert.equal(advance(signal,[bar(0,1.101,1.1012,1.1008,1.101)]).entry,1.101); // gap fills at the open
});
