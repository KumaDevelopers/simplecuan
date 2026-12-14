import test from 'node:test';
import assert from 'node:assert/strict';
import {goldExposureIssue,goldReverseConfirmed} from '../lib/golden-gold-exposure.mjs';
import {readTrend} from '../lib/golden-trend.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
import {supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
const base={market:'XAUUSD',mode:'technical-replay',status:'pending',timeframe:'1h',entry:3750,side:'sell',reverseAtActivation:true,createdAt:100,id:'first'};
for(const side of ['sell','buy']){
 const opposite=side==='buy'?'sell':'buy';
 const candidate={...base,id:'second',timeframe:'30m',side,entry:3680,createdAt:300};
 test('M30/H1 reject a second '+opposite+' before activation regardless of trigger distance',()=>{
  const prior={...base,side};
  assert.ok(goldExposureIssue(candidate,[prior]));
  assert.ok(goldExposureIssue(candidate,[{...prior,side:opposite,entry:3709.50,status:'active',reverseAtActivation:false}]));
  assert.equal(goldExposureIssue(candidate,[{...prior,side:opposite}]),null);
  assert.equal(goldExposureIssue(candidate,[{...prior,mode:'live'}]),null);
  assert.equal(goldExposureIssue({...candidate,market:'BTCUSDT'},[prior]),null);
  assert.equal(goldExposureIssue({...candidate,timeframe:'5m'},[prior]),null);
 });
 test('M30/H1 cooldown uses final side and only observed losses '+side,()=>{
  for(const status of ['cut','sl']){
   const loss={...base,reverseAtActivation:false,side:opposite,status,r:-1,resolvedAt:200};
   assert.ok(goldExposureIssue(candidate,[loss]));
   assert.equal(goldExposureIssue({...candidate,createdAt:3800},[loss]),null);
   assert.equal(goldExposureIssue(candidate,[{...loss,resolvedAt:400}]),null);
   assert.equal(goldExposureIssue(candidate,[{...loss,r:1}]),null);
  }
 });
 test('Final '+side+' needs recent confirmation and no H1 opposition',()=>{
  const d=side==='buy'?1:-1;
  const vote=(frame,x)=>({frame,bar:{close:100+x},f:{fast:100,slow:100-x,atr:1,structureSide:0},prior:{fast:100-x,close:100-x}});
  assert.equal(goldReverseConfirmed(readTrend([vote('4h',d)],d),side),false);
  for(const tf of ['1h','15m','5m'])assert.equal(goldReverseConfirmed(readTrend([vote(tf,-d),vote('4h',d),vote(tf==='5m'?'15m':'5m',d)],d),side),false);
  assert.ok(goldReverseConfirmed(readTrend([vote('15m',d),vote('1h',d)],d),side));
 });
}
test('A historical label keeps the version that published it',()=>{
 assert.ok(supportsGoldenSignalVersion('4.6.4'));
 assert.match(goldenResultLabel({...base,version:'4.6.4',sl:3760,tp:3730},{id:'XAUUSD',category:'Metals',precision:2}),/SIM · v4\.6\.4/);
});
