import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {frames,bucketTime} from '../lib/instruments.mjs';
import {goldenStrategyVersion,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
import {day,distribute} from '../lib/market-policy.mjs';
import {scanPremium,symbols} from '../server/premium.mjs';
import {premiumHistoryStart,replayCandidates,resumePremiumHistory,selectReplay,historyProgress} from '../server/premium-history.mjs';
const now=Date.parse('2026-12-18T07:00:00Z')/1000;
function feed(id,tf,n,at=now){
 const t=bucketTime(at,tf),p=id.endsWith('JPY')?.01:.0001;
 return Array.from({length:n},(_,i)=>{
  const time=t-(n-i)*frames[tf],x=(id.endsWith('JPY')?150:1)+i*p;
  return {time,end:time+frames[tf],closed:true,open:x-p,close:x,low:x-p*1.1,high:x+p*.1};
 });
}
test('Actual BTC release and legacy ledger support',()=>{
 assert.equal(goldenStrategyVersion('BTCUSDT'),'4.6.57');
 assert.ok(supportsGoldenSignalVersion('4.6.31'));
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.46');
});
test('Premium can release during entire current M15 slot, not only first five minutes',async()=>{
 const fx=await scanPremium(null,now+600,(id,tf,n)=>feed(id,tf,n));
 assert.equal(fx.rows.length,3);
 assert.ok(fx.rows.every(s=>s.mode==='live'&&s.createdAt===now+600&&s.version==='4.6.55'));
});
test('Premium historical replay is causal, dated from Dec 11 and never eligible for public release',()=>{
 const raw={'15m':feed('EURUSD','15m',1000),'4h':feed('EURUSD','4h',120),'1d':feed('EURUSD','1d',180)};
 const a=replayCandidates('EURUSD',raw,premiumHistoryStart,now).candidates;
 assert.ok(a.length>0);
 assert.ok(a.every(s=>s.createdAt>=premiumHistoryStart&&s.createdAt<now&&s.mode==='technical-replay'&&s.sourceClosedAt===s.createdAt&&s.validFrom>s.createdAt));
 const pivot=a[Math.floor(a.length/2)];
 const truncated=Object.fromEntries(Object.entries(raw).map(([tf,bars])=>[tf,bars.filter(b=>b.end<=pivot.createdAt+1)]));
 const before=replayCandidates('EURUSD',truncated,premiumHistoryStart,pivot.createdAt+1).candidates.find(s=>s.id===pivot.id);
 for(const k of ['entry','tp','sl','score','createdAt'])assert.equal(before[k],pivot.plan?.[k]??pivot[k]);
 assert.equal(distribute([],[{...pivot,status:'pending',createdAt:now}],now).rows.length,0);
});
test('Replay loads one pair per cycle, ranks chronologically, and retains small checkpoint after completion',async()=>{
 let fx={rows:[]},calls=0;
 for(let i=0;i<symbols.length;i++){
  fx=await resumePremiumHistory(fx,now+i*60,(id,tf,n,at)=>{calls++;return feed(id,tf,n,at)});
  assert.equal(calls,3*(i+1));
 }
 assert.equal(fx.backfill.done,true);
 assert.equal(historyProgress(fx.backfill).checked,9);
 assert.ok(fx.rows.length>0);
 const days=new Set(fx.rows.map(s=>day(s.createdAt)));
 for(const d of days)for(const id of symbols)assert.ok(fx.rows.filter(s=>s.market===id&&day(s.createdAt)===d).length<=3);
 assert.ok(fx.rows.some(s=>day(s.createdAt)==='2026-12-11'));
 assert.ok(fx.rows.some(s=>s.market==='GBPUSD'));
 assert.ok(Object.values(fx.backfill.pairs).every(p=>!('candidates' in p)));
 assert.equal(await resumePremiumHistory(fx,now+900,()=>{throw Error()}),fx);
});
test('Premium UI uses the Golden signal card and matching panel',()=>{
 const ui=readFileSync('components/sc-golden-page.tsx','utf8');
 assert.match(ui,/<section className="golden-panel">/);
 assert.match(ui,/<SignalCard key=/);
});
