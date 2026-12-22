import test from 'node:test';
import assert from 'node:assert/strict';
import {start,hour,replay} from '../server/replay-fx22.mjs';
import {symbols,setup} from '../server/premium.mjs';
const bars=Array.from({length:100},(_,i)=>{
 const time=start-hour+i*900,open=1+i*.0001;
 return {time,end:time+900,open,low:open-.0001,high:open+.0003,close:open+.0001,closed:true};
});
const data=Object.fromEntries(symbols.map(s=>[s,bars]));
test('a missing early hour invalidates momentum even with the latest three hours intact',()=>{
 const a=Array.from({length:14},(_,i)=>({...bars[i],time:start+i*hour,end:start+(i+1)*hour}));
 assert.ok(setup('EURUSD',a,start+14*hour));
 a[0].time-=hour;a[0].end-=hour;
 assert.equal(setup('EURUSD',a,start+14*hour),null);
});
test('SIM ignores subsequent bars and never changes input',()=>{
 const end=start+18*hour;
 const first=replay(data,end);
 assert.ok(first[0].issued>0);
 assert.deepEqual(first,replay(Object.fromEntries(symbols.map(s=>[s,bars.filter(b=>b.end<=end)])),end));
 for(const r of first)for(const s of r.rows){
  assert.equal(s.mode,'technical-replay');assert.ok(!s.resolvedAt||s.resolvedAt<=end);
 }
});
test('missing session bars stop replay, missing warmup is flagged',()=>{
 const end=start+22*hour;
 assert.throws(()=>replay({...data,EURUSD:bars.filter((_,i)=>i!==70)},end),/EURUSD/);
 assert.equal(replay({...data,GBPJPY:bars.filter((_,i)=>i!==24)},end)[0].gaps.length,1);
});
