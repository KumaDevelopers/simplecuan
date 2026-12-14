import test from 'node:test';
import assert from 'node:assert/strict';
import {goldPause,legRetest} from '../lib/golden-gold-pause.mjs';
import {deeperLimitOffset} from '../lib/golden-deeper-limit.mjs';
for (const d of [1,-1])test('M5 impulse, closed prefix and offset '+d,()=>{
 const bars=Array.from({length:51},(_,i)=>{
   const close=3000+d*((i-50)*1.5+(i===50?5:0)),open=close-d*(i===50?6.5:1.5);
   return {closed:true,time:i*300,end:(i+1)*300,open,close,high:Math.max(open,close)+1,low:Math.min(open,close)-1};
 });
 const values=bars.map(x=>({atr:6,fast:x.close-d*3,trend:d}));
 const [p]=goldPause(bars,values,50);
 assert.equal(p.direction,d);
 const limit=p.entry-d*deeperLimitOffset('XAUUSD');
 assert.equal(d*(p.entry-limit),3);
 assert.ok(legRetest(bars,50,d,limit,6));
 assert.deepEqual(goldPause([...bars,{close:0}],values,50),[p]);
 bars[50].closed=false;
 assert.deepEqual(goldPause(bars,values,50),[]);
 bars[50].closed=true;
 bars[42].close-=d*30;
 assert.deepEqual(goldPause(bars,values,50),[]);
});
