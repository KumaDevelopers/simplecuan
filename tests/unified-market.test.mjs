import test from 'node:test';
import assert from 'node:assert/strict';
import {marketRows,fxSnapshot} from '../lib/fx-market.mjs';
import {fx22Reader} from '../server/fx22-view.mjs';
import {start,hour} from '../server/replay-fx22.mjs';
import {scanPremium} from '../server/premium.mjs';
import data from '../server/fx22-m15.json' with {type:'json'};
import {totals,open} from '../lib/market-policy.mjs';
const snapshot=fxSnapshot(await fx22Reader()(null,start+22*hour));
const prior=[-15.1,-17.1,24,-9.3,-23].map((pips,i)=>({id:'live-'+i,engine:'Premium',mode:'live',createdAt:start+(i<2?-1:13)*hour,resolvedAt:start+16*hour,status:i===2?'tp':'sl',pips}));
test('one report, original live ledger, no double counting or simulated orders in scanner',()=>{
 const real={...prior[0],id:'new',createdAt:start+86400,status:'pending',resolvedAt:null,pips:null};
 const other={...prior[0],engine:'Golden',id:'gold'};
 const rows=[...prior,other,real];
 const combined=marketRows(rows,snapshot,'');
 assert.ok(combined.includes(other));
 assert.deepEqual(combined.filter(open),[real]);
 assert.equal(totals(combined.filter(s=>s.engine==='Premium')).net,7.9);
 assert.equal(totals(marketRows(prior,snapshot,'live')).net,-40.5);
 assert.equal(marketRows(rows,snapshot,'technical-replay').length,8);
 assert.equal(marketRows(prior,snapshot,'','createdAt').filter(s=>s.mode==='live').length,2);
 assert.deepEqual(marketRows(combined,snapshot,''),combined);
 assert.deepEqual(marketRows(rows,null,''),rows);
 assert.throws(()=>fxSnapshot({models:[]}));
});
test('23 Dec scanner with shifted 22 Dec candles repeats all 4.6.55 releases and exits',async()=>{
 const shift=86400;
 let fx=null;
 for(let t=start+shift+13*hour;t<=start+shift+22*hour;t+=900){
  fx=await scanPremium(fx,t,async(id,tf)=>tf!=='15m'?[]:data[id].map(([x,open,high,low,close])=>({time:x+shift,end:x+shift+900,closed:true,open,high,low,close})).filter(b=>b.end<=t));
 }
 const normalize=(rows,delta)=>rows.map(s=>[s.market,s.createdAt-delta,s.version,s.side,s.entry,s.tp,s.sl,s.status,s.pips]).sort();
 assert.ok(fx.rows.every(x=>x.mode==='live'));
 assert.deepEqual(normalize(fx.rows,shift),normalize(snapshot.rows,0));
});
