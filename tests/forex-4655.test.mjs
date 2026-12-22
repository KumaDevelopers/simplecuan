import test from 'node:test';
import assert from 'node:assert/strict';
import {symbols,advance,completeHours} from '../server/premium.mjs';
import {day,forexWeekday,totals} from '../lib/market-policy.mjs';
import {premiumHistoryStart as start,resumePremiumHistory} from '../server/premium-history.mjs';
import rows from '../server/premium-dec-replay.json' with {type:'json'};
test('Forex snapshot respects per-pair quotas, expiry and causal activation',()=>{
 for(let i=0;i<8;i++){
  const t=start+86400*i;
  for(const id of symbols){
   const n=rows.filter(s=>s.market===id&&day(s.createdAt)===day(t)).length;
   assert.ok(forexWeekday(t)?n>=1&&n<=3:n===0);
  }
 }
 for(const s of rows){
  assert.equal(s.version,'4.6.55');
  assert.ok(s.validFrom>s.createdAt&&s.resolvedAt>=s.validFrom);
  assert.ok(s.status==='expired'||s.filledAt>s.validFrom&&s.filledAt<=s.expiresAt);
 }
 assert.equal(totals(rows).n,65);
 assert.equal(rows.filter(s=>s.status==='expired').length,13);
});
test('Gap keeps issued levels, fill reprices risk, SL first on ambiguity',()=>{
 const t=start+14*3600;
 const s={market:'EURUSD',orderType:'stop',side:'buy',validFrom:t,expiresAt:t+7200,status:'pending',entry:1.1,tp:1.101,sl:1.098};
 const b={time:t,end:t+3600,closed:true,open:1.102,high:1.104,low:1.099,close:1.103};
 const out=advance(s,[b]);
 assert.equal(out.entry,1.102);assert.equal(out.sl,1.1);assert.equal(out.status,'sl');
 assert.equal(out.plan.entry,1.1);assert.equal(s.status,'pending');
 assert.equal(advance(s,[{...b,high:1.0999,open:1.099,close:1.099}]).status,'pending');
 assert.equal(completeHours([{...b,time:t+2700}],b.end).length,0);
});
test('Upgrade replaces old Forex SIM only and keeps LIVE when fallback is needed',async()=>{
 const live={...rows[0],id:'saved',mode:'live'};
 let fx={rows:[live,{...rows[1],id:'legacy',version:'4.6.52'}],backfill:{done:true,version:'4.6.52'}};
 for(let i=0;i<30&&!fx.backfill?.pairs?.[symbols.at(-1)]?.archived;i++)
  fx=await resumePremiumHistory(fx,start+8*86400+i*180,async()=>[]);
 assert.ok(fx.backfill.done);
 assert.equal(fx.rows.filter(s=>s.mode==='live').length,1);
 assert.ok(fx.rows.includes(live)&&!fx.rows.some(s=>s.id==='legacy'));
 // LIVE occupies the first SIM slot for this pair.
 assert.equal(fx.rows.length,rows.length);assert.ok(!fx.rows.some(s=>s.id===rows[0].id));assert.ok(fx.rows.filter(s=>s.mode!=='live').every(s=>s.version==='4.6.55'));
});
