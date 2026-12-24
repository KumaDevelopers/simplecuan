import test from 'node:test';
import assert from 'node:assert/strict';
import {scanPremium,symbols} from '../server/premium.mjs';
import {replayCandidates} from '../server/premium-history.mjs';
import {withForexArchive} from '../server/forex-archive.mjs';
import {frames,bucketTime} from '../lib/instruments.mjs';
import {midnight} from '../lib/market-history.mjs';
const start=midnight('2026-12-17');
function feed(t,d=1){
 return (id,tf,n)=>{
  const p=id.endsWith('JPY')?.01:.0001;
  return Array.from({length:n},(_,i)=>{
   const time=bucketTime(t,tf)-(n-i)*frames[tf],x=(id.endsWith('JPY')?150:1)+d*i*p;
   return {time,end:time+frames[tf],closed:true,open:x-d*p,close:x,low:x-2*p,high:x+2*p};
  });
 };
}
test('live 55 follows momentum at both session boundaries and matches replay',async()=>{
 for(const h of [12,13,14,17,19,20])for(const d of [-1,1]){
  const t=start+h*3600,read=feed(t,d);
  const fx=await scanPremium(null,t,read);
  assert.equal(fx.rows.length,h>=13&&h<=19?3:0);
  for(const s of fx.rows){
   assert.equal(s.version,'4.6.69');assert.equal(s.orderType,'stop');
   assert.equal(s.side,d===1?'buy':'sell');assert.equal(s.validFrom,t+3600);
   const [sim]=replayCandidates(s.market,{'15m':read(s.market,'15m',200),'1d':[],'4h':[]},t,t+1).candidates;
   assert.deepEqual(sim,{...s,mode:'technical-replay'});
  }
 }
});
test('December SIM switches without overwriting earlier live limits',async()=>{
 const t=start+14*3600;
 const live={market:symbols[0],id:'fx68-old',mode:'live',version:'4.6.68',orderType:'limit',timeframe:'1h',createdAt:t-3600,validFrom:t+3600,expiresAt:t+7200,status:'pending',side:'sell',entry:1.1,sl:1.103,tp:1.098};
 const fx=await scanPremium({rows:[live]},t,feed(t));
 assert.deepEqual(fx.rows.filter(s=>s.market===live.market),[live]);
 const view=withForexArchive({rows:[live,{...live,id:'sim67',version:'4.6.67',mode:'technical-replay'}]},start+5*86400);
 assert.equal(view.forexArchive.count,78);
 assert.deepEqual(view.rows.filter(s=>s.version!=='4.6.55'),[live]);
});
