import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goldChannelFollow} from '../lib/gold-reclaim.mjs';
import {goldReverseConfirmed} from '../lib/golden-gold-exposure.mjs';
for(const d of [1,-1]){
 const price=x=>100+d*(x-100);
 const bars=Array.from({length:56},(_,i)=>{
  const [open,low,high,close]=i===55?[102,101,106,105]:[103,99,104,102];
  return {time:i*300,end:(i+1)*300,closed:true,open:price(open),close:price(close),low:price(d>0?low:high),high:price(d>0?high:low)};
 });
 const values=bars.map((_,i)=>({fast:price(99+(i-54)*.1),trend:d,atr:4}));
 test('Gold channel confirmation on a new closed bar '+d,()=>{
  const b=bars.at(-1);
  const s=goldChannelFollow(bars,values,55)[0];
  assert.equal(s.direction,d);
  assert.equal(s.entry-3*d,price(104));
  assert.equal(s.priceAction.confirmationClosedAt,b.end);
  for(const change of [{closed:false},{time:b.time+300},{close:price(104)}])
    assert.deepEqual(goldChannelFollow([...bars.slice(0,-1),{...b,...change}],values,55),[]);
  assert.equal(goldReverseConfirmed({fast:d,quarter:-d,hourDirection:0},d===1?'buy':'sell'),false);
 });
}
