import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goldRejectionIssue,nearTargetReversal} from '../lib/golden-rejection.mjs';
import {goldOnePipStats} from '../lib/golden-result-label.mjs';
for(const d of [-1,1])test('XAU invalidation only before entry, mirrored '+d,()=>{
 const s={market:'XAUUSD',timeframe:'5m',status:'pending',createdAt:3600,limitOffset:{},entry:100,side:d===1?'buy':'sell',atr:4,tp:100+d*8,watchGoldRejection:true,costs:{spread:.3,commission:.1,slippage:.1}};
 const bar={closed:true,high:d===1?107.4:96,low:d===1?104:92.6,open:100+d*7,close:100+d*5};
 assert.ok(nearTargetReversal(s,bar));
 assert.equal(nearTargetReversal(s,{...bar,[d===1?'low':'high']:100}),false);
 assert.equal(nearTargetReversal({...s,status:'active'},bar),false);
 assert.equal(nearTargetReversal(s,{...bar,closed:false}),false);
 assert.ok(goldRejectionIssue({...s,priceAction:{brokenLevel:100+d*2}},[]));
 const bars=Array.from({length:12},(_,i)=>({time:i*300,end:(i+1)*300,low:100,high:103,open:101,close:102,closed:true}));
 assert.equal(goldRejectionIssue(s,bars),goldRejectionIssue(s,[...bars,{...bar,end:3900}]));
});
test('sub-pip result kept in denominator without rewriting raw trades',()=>{
 const cut={status:'cut',entry:3700,exit:3700.41,side:'buy',r:.001,costs:{spread:.3,commission:.1}};
 assert.deepEqual(goldOnePipStats([cut,{...cut,exit:3701.4},{...cut,status:'cancelled'}]),{wins:1,closed:2,nearFlat:1,rate:50});
 assert.equal(cut.r,.001);
});
