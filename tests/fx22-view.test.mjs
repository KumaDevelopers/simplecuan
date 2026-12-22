import test from 'node:test';
import assert from 'node:assert/strict';
import {fx22Reader} from '../server/fx22-view.mjs';
import {start,hour} from '../server/replay-fx22.mjs';
import {totals} from '../lib/market-policy.mjs';
const cutoff=start+22*hour;
test('recomputes frozen SIM separately with no live rows',async()=>{
 const r=await fx22Reader()(()=>{throw Error()},cutoff);
 assert.equal(r.end,cutoff);
 assert.equal(r.models.length,5);
 for(const m of r.models)assert.ok(m.rows.every(x=>x.mode==='technical-replay'&&x.createdAt>=start));
 const t=totals(r.models[0].rows);
 assert.deepEqual([t.n,t.wr,t.net],[5,60,7.9]);
 assert.equal(totals(r.models.find(m=>m.model==='55+eksposur').rows).net,23);
});
test('missing bars retain last valid cutoff, only complete hours advance',async()=>{
 const read=fx22Reader();
 const offline=await read(async()=>{throw Error()},cutoff+hour);
 assert.ok(offline.partial);assert.equal(offline.end,cutoff);
 const bars=Array.from({length:8},(_,i)=>({time:cutoff+i*900,end:cutoff+(i+1)*900,closed:true,low:1,high:1,open:1,close:1}));
 const part=await read(async id=>id==='EURUSD'?bars.slice(0,7):bars,cutoff+2*hour);
 assert.ok(part.partial);assert.equal(part.end,cutoff+hour);
 const full=await read(async()=>bars,cutoff+2*hour+301);
 assert.equal(full.end,cutoff+2*hour);assert.equal(full.partial,false);
});
