import test from 'node:test';
import assert from 'node:assert/strict';
import {directionPlan, intendedSide,reconcileDirection,closedQuote} from '../lib/golden-dominance.mjs';
import {visibleGoldenSignals} from '../lib/golden-display.mjs';
import {sharedOptions} from '../server/golden-shared.mjs';
const vote=side=>({aligned:side==='sell'?3:0,blocked:false});
const quote=()=>({frame:'5m',at:900,bar:{time:600,end:900,open:99,high:102,low:98,close:99,closed:true}});
for(const market of ['XAUUSD','BTCUSDT']){
 const old={id:'a',status:'active',market,side:'buy',score:94,entry:100,tp:110,sl:90,timeframe:'15m',createdAt:300,filledAt:300,fillObservedAt:600,lastEvaluatedAt:900,activationSource:{side:'sell'},costs:{spread:.3,commission:.1,slippage:.1}};
 const next={...old,activationSource:undefined,id:'b',side:'sell',score:90,timeframe:'5m',createdAt:900,status:'pending',filledAt:null,fillObservedAt:null};
 test(market+' weaker rival rejected, same direction remains eligible',()=>{
   assert.ok(sharedOptions.oneDirection);
   assert.ok(directionPlan(next,[old],vote,quote).reason);
   assert.ok(directionPlan({...next,score:100},[old],vote,quote).reason);
   const pending={...old,status:'pending',filledAt:null,fillObservedAt:null};
   assert.equal(directionPlan({...next,score:95},[pending],vote,quote).changes[0].status,'cancelled');
   assert.ok(directionPlan(next,[pending],vote,quote).reason);
   assert.ok(directionPlan(next,[old],()=>({aligned:1}),quote).reason);
   assert.deepEqual(directionPlan({...next,side:'buy'},[old],vote,quote).changes,[]);
   assert.equal(intendedSide({...next,reverseAtActivation:true}),'buy');
 });
 test(market+' higher confirmed score wins across TF with observed costs and no changes to history',()=>{
   const pending={...old,id:'c',status:'pending',filledAt:null};
   const done={...old,id:'d',status:'sl'};
   const stronger={...next,status:'active',score:95,filledAt:900,fillObservedAt:900};
   const change=directionPlan(stronger,[old,pending,done],vote,quote);
   assert.deepEqual(change.changes.map(s=>s.status),['cut','cancelled']);
   assert.equal(change.changes[0].exit,98.9);
   assert.ok(change.changes[0].r<0);
   assert.equal(old.status,'active');
   assert.ok(directionPlan(stronger,[old,pending],vote,()=>null).reason);
 });
 test(market+' existing opposite active positions and missing quote',()=>{
   const sell={...next,status:'active',filledAt:900,fillObservedAt:900,sl:110,tp:90};
   const repaired=reconcileDirection([old,sell],vote,900,quote);
   assert.deepEqual(repaired.map(s=>s.status),['active','cut']);
   assert.equal(repaired[1].exit,99.1);
   assert.deepEqual(reconcileDirection([sell,old],vote,900,quote).map(s=>s.status),['cut','active']);
   assert.deepEqual(reconcileDirection([old,{...sell,score:94}],vote,900,quote).map(s=>s.status),['active','cut']);
   const held=reconcileDirection([old,sell],vote,900,()=>null);
   assert.deepEqual(visibleGoldenSignals(held,900).map(s=>s.id),['a']);
   assert.equal(closedQuote(old,{'5m':[quote().bar]},1201),null);
   const sim=reconcileDirection([sell],vote,900,quote,[old]);
   assert.equal(sim[0].status,'cut');assert.equal(old.status,'active');
 });
}
