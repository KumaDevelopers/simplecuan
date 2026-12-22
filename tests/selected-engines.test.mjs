import test from 'node:test';
import assert from 'node:assert/strict';
import {scanPremium} from '../server/premium.mjs';
import {frames,bucketTime} from '../lib/instruments.mjs';
import {fx22Reader} from '../server/fx22-view.mjs';
import {totals} from '../lib/market-policy.mjs';
const at=Date.parse('2026-12-22T22:00:00+07:00')/1000;
test('Premium 4.6.55 replay totals at 22 WIB',async()=>{
 const report=await fx22Reader()(null,at);
 const rows=report.models.find(x=>x.model==='4.6.55').rows;
 const {n,tp,sl,cp,cl,wr,net}=totals(rows);
 assert.deepEqual([rows.length,n,tp,sl,cp,cl,wr,net],[10,5,3,1,0,1,60,7.9]);
});
test('new live Forex orders follow 4.6.55 momentum',async()=>{
 const t=at-6*3600;
 const fx=await scanPremium(null,t,(id,tf,n)=>Array.from({length:n},(_,i)=>{
  const time=bucketTime(t,tf)-(n-i)*frames[tf],p=id.endsWith('JPY')?.01:.0001,x=(p===.01?150:1)+i*p;
  return {time,end:time+frames[tf],closed:true,open:x-p,close:x,low:x-2*p,high:x+2*p};
 }));
 assert.equal(fx.rows.length,3);
 for(const s of fx.rows)assert.deepEqual([s.version,s.orderType,s.side],['4.6.55','stop','buy']);
});
