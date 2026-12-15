import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {recoveredGoldBooks} from '../server/gold-history-recovered.mjs';
import {goldDisplayReplay,goldHistoryStats,historicalGoldRecord,retainGoldSimArchives,GOLD_HISTORY_SECONDS} from '../lib/gold-shared-history.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {backfill} from '../server/gold-replay.mjs';
import {displayedGoldenCounterparts,isGoldenOutcome,signalVisuals} from '../lib/golden-display.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
const [audit,legacy]=recoveredGoldBooks;
const date=s=>goldenWibDay(s.filledAt??s.createdAt);
const at=audit.asOf+3600;
const market={id:'XAUUSD',precision:2};
const state=(signals=[],other={})=>({market,replayReport:{version:'4.6.29',signals},goldRecoveryBooks:recoveredGoldBooks,...other});

test('recovery matches all original audit trade fields and counts by WIB activation',()=>{
 const keys=['filledAt','createdAt','resolvedAt','entry','side','timeframe','executionTimeframe','method','status','r'];
 const originalAuditDigest='e3d75b287758190f2d6bee7786e70c0a51c5273fa0f6c0c3bdb74526df763e84';
 const fields=audit.signals.map(s=>Object.fromEntries(keys.map(k=>[k,s[k]??null])));
 assert.equal(createHash('sha256').update(JSON.stringify(fields)).digest('hex'),originalAuditDigest);
 assert.equal(audit.signals.length,24);
 for(const [d,fills,closed,wins,losses,unresolved] of [['2026-12-11',7,6,5,1,1],['2026-12-14',12,11,8,3,1],['2026-12-15',5,5,5,0,0]]){
   const rows=audit.signals.filter(s=>date(s)===d);
   assert.deepEqual(goldHistoryStats(rows),{fills,closed,wins,losses,unresolved,winRate:100*wins/closed});
 }
 assert.ok(recoveredGoldBooks.every(b=>b.signals.every(historicalGoldRecord)));
});
test('December 10 is an original 4.6.16 diagnostic record, not a new 4.6.29 trade',()=>{
 const rows=legacy.signals.filter(s=>goldenWibDay(s.filledAt)==='2026-12-10');
 assert.equal(rows.length,1); assert.equal(rows[0].version,'4.6.16'); assert.equal(rows[0].status,'tp');
 assert.equal(rows[0].id,'gm3-sim:XAUUSD:1h:1796918400:sell:gold-flex-pullback-v461');
 assert.ok(!audit.signals.some(s=>date(s)==='2026-12-10'));
});
test('chart recovers old days and real outcomes, without duplicate IDs, old active trades or other-version contamination',()=>{
 const current=audit.signals.filter(s=>date(s)==='2026-12-15');
 const recent={...current[0],r:.5};
 const existing=[recent,...current.slice(1)];
 const book={...legacy,signals:[...legacy.signals,{...legacy.signals[0],id:'old-active',status:'active'}]};
 const input=state(existing,{goldRecoveryBooks:[audit,book]});
 const before=JSON.stringify(input);
 const rows=goldDisplayReplay(input);
 assert.equal(JSON.stringify(input),before);
 assert.equal(rows.find(s=>s.id===recent.id),recent);
 assert.equal(new Set(rows.map(s=>s.id)).size,rows.length);
 assert.equal(rows.filter(s=>date(s)==='2026-12-11').length,6);
 assert.equal(rows.filter(s=>date(s)==='2026-12-14').length,11);
 assert.equal(rows.filter(s=>date(s)==='2026-12-15').length,5);
 assert.equal(rows.filter(s=>date(s)==='2026-12-10'&&s.version==='4.6.16').length,1);
 assert.ok(!rows.some(s=>s.id==='old-active'||s.historyOrigin&&s.status==='unresolved'));
 assert.ok(rows.filter(s=>s.historyOrigin).every(s=>s.mode==='technical-replay'&&isGoldenOutcome(s)));
 const first=rows.find(s=>date(s)==='2026-12-11');
 const t=Math.floor(first.createdAt/300)*300;
 const bars=Array.from({length:40},(_,i)=>({time:t+i*300,end:t+(i+1)*300,open:3670,high:3675,low:3665,close:3670,closed:true}));
 const visual=signalVisuals([first],{bars,period:300,asOf:at});
 assert.ok(visual.labels.some(l=>l.id===first.id));
 assert.match(goldenResultLabel(first,market),/SIM.*v4\.6\.29/);
});
test('server archive retains multiple versions and any dropped terminal record; does not reactivate or overwrite',()=>{
 const old=legacy.signals.find(s=>isGoldenOutcome(s));
 const next=audit.signals.find(s=>isGoldenOutcome(s));
 const prev={previousGoldSim:legacy,replayReport:{version:'4.6.29',signals:[next]},goldSimArchives:[]};
 const saved=retainGoldSimArchives(prev,{signals:[]},at);
 assert.ok(saved.some(b=>b.version==='4.6.16'&&b.signals.some(s=>s.id===old.id)));
 assert.ok(saved.some(b=>b.version==='4.6.29'&&b.signals.some(s=>s.id===next.id)));
 const conflicting={...next,r:0,status:'unresolved',exit:null};
 const later=retainGoldSimArchives({goldSimArchives:saved,replayReport:{signals:[conflicting]}},{signals:[conflicting]},at+60);
 assert.deepEqual(later.find(b=>b.version==='4.6.29').signals.find(s=>s.id===next.id),next);
 assert.equal(retainGoldSimArchives({goldSimArchives:saved},{signals:[]},at+GOLD_HISTORY_SECONDS+1).length,0);
});
test('no archive injection into BTC; LIVE still takes display priority on duplicate setup',()=>{
 const btc=[{id:'btc'}];
 assert.equal(goldDisplayReplay({market:{id:'BTCUSDT'},replayReport:{signals:btc},goldRecoveryBooks:recoveredGoldBooks}),btc);
 const sim=audit.signals[0],live={...sim,id:sim.id.replace('gm3-sim','gm3'),mode:'live'};
 assert.ok(displayedGoldenCounterparts([live],[sim]).has(sim.id));
});
test('long history backfill can fetch beyond previous 1000/3000 limit, without fake candles',async()=>{
 const period=60;
 const bars=Array.from({length:10400},(_,i)=>({time:100000+(i+1)*period,end:100000+(i+2)*period,closed:true}));
 const calls=[];
 const out=await backfill('1m',bars.slice(-1000),10260,async(_symbol,_tf,n,before)=>{calls.push(n);return bars.filter(b=>b.time<before).slice(-n)});
 assert.equal(out.length,10260); assert.deepEqual(out,bars.slice(-10260));
 assert.ok(calls.length>4&&calls.every(n=>n<=1000));
});
