import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceGoldenSignal,GOLDEN_RELEASE,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
const t=1797470000;
const trade=(side='buy')=>{
 const d=side==='buy'?1:-1;
 return {id:'example',version:GOLDEN_RELEASE,market:'XAUUSD',mode:'technical-replay',timeframe:'5m',executionTimeframe:'1m',side,status:'active',createdAt:t-300,lastEvaluatedAt:t,fillObservedAt:t,filledAt:t-60,entry:3677.64,sl:3677.64-d*2.96,tp:3677.64+d*5.59,tick:.01,riskWithCosts:3.46,costs:{spread:.3,commission:.1,slippage:.1},profitProtection:true,goldTrendTrail:true,goldTrendRoom:true,goldNearTargetGuard:true};
};
const bar=(i,o,h,l,c)=>({time:t+i*60,end:t+(i+1)*60,open:o,high:h,low:l,close:c,closed:true});
test('gold old ledger remains readable',()=>assert.ok(supportsGoldenSignalVersion('4.6.41')));
test('near TP wick followed by weak close exits on observed close with costs, not imaginary trailing fill',()=>{
 const s=advanceGoldenSignal(trade(),bar(0,3678,3682.02,3677.9,3679.02));
 assert.equal(s.status,'cut');assert.equal(s.exit,3678.92);assert.ok(s.r>0);assert.ok(s.nearTargetExit);
 const loss=advanceGoldenSignal(trade(),bar(0,3678,3682.02,3676.4,3676.7));
 assert.equal(loss.status,'cut');assert.equal(loss.exit,3676.6);assert.ok(loss.r<0);
});
test('near TP protection arms from close, then protects profit on next observed bar',()=>{
 const s=advanceGoldenSignal(trade(),bar(0,3678,3682.02,3677.9,3681.7));
 assert.equal(s.status,'active');assert.equal(s.trailingStop.price,3679.54);
 const r=advanceGoldenSignal(s,bar(1,3681.7,3682.2,3674.5,3675));
 assert.equal(r.status,'cut');assert.equal(r.exit,3679.44);assert.ok(r.r>0);
});
test('sell mirrored, no pre-fill wick, no invented exits when SL already crossed',()=>{
 const x=trade('sell');
 const s=advanceGoldenSignal(x,bar(0,3677,3678,3673.26,3677));
 assert.equal(s.status,'cut');assert.ok(s.r>0);
 assert.equal(advanceGoldenSignal(trade(),bar(0,3678,3682.02,3674,3676)).status,'sl');
 const early={...trade(),fillObservedAt:t+60};
 assert.equal(advanceGoldenSignal(early,bar(0,3678,3682.02,3677.9,3679)).nearTargetExit,undefined);
 assert.equal(advanceGoldenSignal(trade(),{...bar(0,3678,3682.02,3677.9,3679),closed:false}).nearTargetExit,undefined);
});
