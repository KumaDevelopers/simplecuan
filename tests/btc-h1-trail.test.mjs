import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepBTC,legacyOpen} from '../server/btc-h1-trail.mjs';
const t=1800000000;
const hourly=Array.from({length:22},(_,i)=>({time:t+(i-22)*3600,end:t+(i-21)*3600,open:10000,low:9950,high:10050,close:10000,volume:100,closed:true}));
Object.assign(hourly.at(-1),{high:10200,close:10200,volume:125});
const quote={time:t,end:t+300,open:10200,high:10200,low:9700,close:10200,updated:t*1000,closed:false};
const active=stepBTC([],hourly,[quote],t);
test('one fresh entry, old lows ignored, no duplicate after restart',()=>{
 assert.equal(active.length,1);
 assert.equal(active[0].side,'buy');
 assert.deepEqual(stepBTC(JSON.parse(JSON.stringify(active)),hourly,[quote],t),active);
 assert.equal(legacyOpen({signals:active}),false);
 assert.equal(legacyOpen({signals:[{status:'pending'}]}),true);
});
test('stale, missing volume, low volatility or blackout cannot open',()=>{
 assert.equal(stepBTC([],hourly,[quote],t+302).length,0);
 assert.equal(stepBTC([],hourly,[quote],t,[{knownAt:t,from:t,until:t+3600}]).length,0);
 assert.equal(stepBTC([],hourly,[quote],t,[],false).length,0);
 for(const rows of [hourly.map(b=>({...b,volume:100})),hourly.map(b=>({...b,low:9999,high:b.close}))])
  assert.equal(stepBTC([],rows,[quote],t).length,0);
});
test('stop moves only on M5 close, trail is enforced on next bar',()=>{
 const first={...quote,close:10450,high:10450};
 assert.equal(stepBTC(active,hourly,[first],t+90)[0].trailingStop,undefined);
 const rows=stepBTC(active,hourly,[{...first,closed:true}],t+300);
 assert.ok(rows[0].trailingStop.price>rows[0].entry);
 const next={time:t+300,end:t+600,open:10450,low:10200,high:10460,close:10300,closed:true};
 const [s]=stepBTC(rows,hourly,[next],t+600);
 assert.equal(s.status,'cut');assert.ok(s.r>0);
 assert.equal(active[0].status,'active');
});
test('simultaneous stop and target prioritizes stop, gap is not silently skipped',()=>{
 const bar={...quote,high:12000,low:9000,closed:true};
 assert.equal(stepBTC(active,hourly,[bar],t+300)[0].status,'sl');
 assert.throws(()=>stepBTC(active,hourly,[{...bar,time:t+300}],t+600),/gap/);
});
