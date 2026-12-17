import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceGoldenSignal,summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {goldenDailyReport} from '../lib/golden-daily.mjs';
import {goldDisplayReplay} from '../lib/gold-shared-history.mjs';
import {recoveredGoldBooks} from '../server/gold-history-recovered.mjs';
import {m5RetestIssue} from '../lib/gold-reclaim.mjs';


const t=1796790000, market={id:'XAUUSD',precision:2};
for(const d of [1,-1])for(const mode of ['live','technical-replay']){
 const side=d===1?'buy':'sell';
 const s={mode,market:market.id,version:'4.6.38',timeframe:'5m',executionTimeframe:'5m',
 side,status:'active',createdAt:t-600,filledAt:t-300,fillObservedAt:t,lastEvaluatedAt:t,
 entry:3700,sl:3700-5*d,tp:3700+10*d,tick:.01,profitProtection:true,
 costs:{spread:.2,commission:.1,slippage:.1}};
 const bar=(i,lo,hi,close,open=lo)=>({time:t+300*i,end:t+300*(i+1),closed:true,
 open:3700+d*open,low:3700+d*(d===1?lo:hi),high:3700+d*(d===1?hi:lo),close:3700+d*close});
 test(mode+' '+side+' restores progressive Gold trailing for new and existing M5',()=>{
   for(const version of ['4.6.38','4.6.39']){
     const a=advanceGoldenSignal({...s,version},bar(0,0,8.5,8.1));
     assert.equal(a.trailingStop.price,3700+d*5);
     const b=advanceGoldenSignal(a,bar(1,6,9.8,9.6,8.1));
     assert.equal(b.trailingStop.price,3700+d*8);
     assert.equal(advanceGoldenSignal(b,bar(2,9,10,10,9.6)).status,'tp');
   }
 });
 test('Gold retest confirmation '+mode+side,()=>{
   const x={...s,method:'gold-leg-retest',priceAction:{channel:true,body:-.2}};
   assert.match(m5RetestIssue(x,{},d),/M15/);
   assert.match(m5RetestIssue(x,{quarter:d},d,3700+d),/EMA20/);
   assert.equal(m5RetestIssue(x,{quarter:d},d,3700-d),null);
   assert.match(m5RetestIssue({...x,priceAction:{reclaim:true,level:3700+d}}, {fast:d},d),/reclaim/);
   assert.match(m5RetestIssue({...x,method:'gold-snr-break-v432'}, {quarter:-d},d),/M15/);
   assert.equal(m5RetestIssue({...x,timeframe:'15m'}, {},d),null);
   assert.equal(m5RetestIssue({...x,market:'BTCUSDT'}, {},d),null);
 });
}
import {goldMinuteReplayPath} from '../lib/golden-xau-replay.mjs';
test('M5 fallback after M1 stops, never overlapping partial minutes',()=>{
 const f=[0,300,600,900].map(time=>({time,end:time+300}));
 const m=[300,360,900].map(time=>({time,end:time+60}));
 assert.deepEqual(goldMinuteReplayPath(f,m),[f[0],m[0],m[1],f[2],m[2]]);
});
test('archived daily SIM uses chart records once, isolated from LIVE',()=>{
 const records=goldDisplayReplay({market,goldRecoveryBooks:[...recoveredGoldBooks,...recoveredGoldBooks]});
 const report=mode=>goldenDailyReport(records,1797472800,summarizeGoldenSignals,mode,['5m']).days;
 const days=report('technical-replay');
 assert.equal(days['2026-12-15'].outcomes.closed,5);
 assert.equal(days['2026-12-14'].outcomes.closed,11);
 assert.equal(days['2026-12-14'].outcomes.wins,8);
 assert.equal(days['2026-12-13'],undefined);
 assert.equal(report('live')['2026-12-15'],undefined);
});
