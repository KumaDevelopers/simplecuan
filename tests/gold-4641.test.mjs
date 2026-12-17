import test from 'node:test';
import assert from 'node:assert/strict';
import {combinedRows,combinedDaily,statusGroups} from '../lib/golden-combined.mjs';
import {goldM5ReleaseIssue} from '../lib/golden-engine.mjs';
const base={market:'XAUUSD',mode:'live',id:'a',timeframe:'5m',side:'sell',method:'m',score:90,createdAt:1000,sourceClosedAt:999,resolvedAt:2000,status:'sl',r:-1};
const sim={...base,mode:'technical-replay',id:'b',status:'tp',r:1};
const state={market:{id:'XAUUSD'},signals:[base],replayReport:{signals:[sim]}};
test('LIVE takes precedence, resolved replay fills unresolved once',()=>{
 assert.deepEqual(combinedRows(state),[base]);
 assert.deepEqual(combinedRows({...state,signals:[{...base,status:'unresolved',r:null}]}),[sim]);
});
test('combined daily counts unique setups, ignores cancel and pending for WR',()=>{
 const rows=combinedRows({...state,replayReport:{signals:[sim,{...sim,id:'c',sourceClosedAt:995,status:'cut'}, {...sim,id:'d',sourceClosedAt:996,status:'cancelled',r:null},{...sim,id:'e',sourceClosedAt:997,status:'pending',resolvedAt:null,r:null}]}});
 const day=combinedDaily(rows,3000).days['1970-01-01'];
 assert.equal(day.issued.totalSignals,4);
 assert.equal(day.outcomes.winRate,50);
 assert.deepEqual(Object.values(statusGroups(state,rows)).map(x=>x.length),[1,2,1]);
 assert.equal(combinedDaily([],3000).days['1970-01-01'].outcomes.winRate,null);
});
test('M5 requires score and recovery after opposing impulse on both sides',()=>{
 for(const side of ['sell','buy']){
  const d=side==='sell'?1:-1,bars=[{}, {open:100,close:100+2*d},{close:100+d}],values=[{atr:1}];
  assert.match(goldM5ReleaseIssue({...base,side},bars,2,values),/ATR/);
  bars[2].close=100-d;
  assert.equal(goldM5ReleaseIssue({...base,side},bars,2,values),null);
  assert.match(goldM5ReleaseIssue({...base,side,score:89},bars,2,values),/90/);
  assert.equal(goldM5ReleaseIssue({...base,market:'BTCUSDT',score:80},bars,2,values),null);
 }
});
