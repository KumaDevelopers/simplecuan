import {test} from 'node:test';
import assert from 'node:assert/strict';
import {premium67,advance} from '../server/premium.mjs';
import {pip} from '../lib/market-policy.mjs';
test('premium 67 targets net parity with a three pip round trip allowance',()=>{
 for(const id of ['EURJPY','EURUSD'])for(const d of [1,-1]){
 const p=pip(id),entry=p===.01?160:1.15;
 const s={market:id,side:d===1?'buy':'sell',sourceClosedAt:7*3600,entry,sl:entry-d*20*p,score:75,reasons:[]};
 const bars=Array.from({length:14},()=>({open:entry,close:entry+d*p}));
 const result=premium67(s,bars);
 assert.equal(result.netRR,1);
 assert.equal(Math.round(d*(result.tp-entry)/p),26);
 assert.equal(premium67({...s,score:85},bars),null);
 assert.equal(premium67({...s,sourceClosedAt:8*3600},bars),null);
 bars[0].open=entry+2*d*p;assert.equal(premium67(s,bars),null);
 }
});
test('no small profit cut on a reversal; older plans unchanged',()=>{
 const t=Date.parse('2026-10-07T08:00Z')/1000;
 const s={orderType:'stop',status:'active',validFrom:t,market:'EURUSD',side:'buy',entry:1.1,sl:1.098,tp:1.1026};
 const bars=[{time:t,end:t+3600,open:1.1012,low:1.1005,high:1.1015,close:1.101,closed:true}];
 assert.equal(advance({...s,version:'4.6.67'},bars).status,'active');
 assert.equal(advance({...s,version:'4.6.66'},bars).status,'cut');
});
