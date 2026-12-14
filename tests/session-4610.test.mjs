import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionReplay} from '../lib/golden-session-replay.mjs';
const base=Date.UTC(2025,0,6)/1000;
const series=(n,step)=>Array.from({length:n},(_,i)=>{
 const end=base+15*3600-(n-i-1)*step;
 return {closed:true,time:end-step,end};
});
const input={market:'XAUUSD',mode:'technical-replay',frames:{'5m':series(420,300),'1m':series(1000,60)},asOf:base+13*3600};
test('session replay reconstructs morning across capped windows and passes only closed candles',()=>{
 const calls=[];
 const r=sessionReplay(input,o=>{
  assert.equal(o.options.replayFrom,calls.at(-1));
  for(const rows of Object.values(o.frames)){
   assert.ok(rows.length<=180&&rows.every(x=>x.closed&&x.end<=o.asOf));
  }
  calls.push(o.asOf);
  const signals=[...o.previousSignals];
  if(o.asOf===base+10800)signals.push({id:'morning'});
  return {evaluatedAt:o.asOf,signals};
 });
 assert.deepEqual(calls.map(t=>(t-base)/3600),[3,6,9,12,13]);
 assert.deepEqual(r.report.signals,[{id:'morning'}]);
});
test('existing checkpoint takes priority and does not repeat prior steps',()=>{
 const from=base+12*3600;
 const r=sessionReplay({...input,options:{replayFrom:from},previousSignals:[{id:'existing'}]},o=>o);
 assert.equal(r.report.options.replayFrom,from);
 assert.equal(r.report.previousSignals[0].id,'existing');
 assert.deepEqual(r.steps,[]);
});
test('do not create synthetic history on short feed or enter live path',()=>{
 const r=sessionReplay({...input,frames:{'5m':series(10,300)}},o=>o);
 assert.deepEqual(r.steps,[]);
 assert.throws(()=>sessionReplay({...input,mode:'live'}));
 assert.throws(()=>sessionReplay({...input,market:'BTCUSDT'}));
});
