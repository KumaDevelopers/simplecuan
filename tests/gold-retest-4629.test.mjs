import test from 'node:test';
import assert from 'node:assert/strict';
import {goldChannelRetest,goldBaseRetest} from '../lib/gold-reclaim.mjs';

for(const detect of [goldChannelRetest,goldBaseRetest]){
 test(detect.name+' uses closed contiguous data, mirrored limits and no future bar',()=>{
  const bars=Array.from({length:60},(_,i)=>({time:i*300,end:i*300+300,open:100,close:101,low:99,high:103,closed:true}));
  bars[54].close=100;
  const values=bars.map((_,i)=>({fast:99+i*.02,atr:3,trend:1}));
  const [setup]=detect(bars,values,55);
  assert.equal(setup.direction,1);
  assert.ok(setup.entry-3<bars[55].close && setup.entry-3>=setup.structure);
  assert.equal(setup.priceAction.confirmationClosedAt,bars[55].end);
  const [sell]=detect(bars.map(b=>({...b,low:200-b.high,high:200-b.low,open:200-b.open,close:200-b.close})),
    values.map(v=>({...v,trend:-1,fast:200-v.fast})),55);
  assert.equal(sell.direction,-1);
  assert.equal(sell.entry+setup.entry,200);
  bars[56].low=0;
  assert.deepEqual(detect(bars,values,55),[setup]);
  bars[55].closed=false;
  assert.deepEqual(detect(bars,values,55),[]);
  bars[55].closed=true;
  bars[53].end--;
  assert.deepEqual(detect(bars,values,55),[]);
 });
}
