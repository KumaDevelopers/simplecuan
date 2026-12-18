import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {goldenLabelTime,signalVisuals} from '../lib/golden-display.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
import {goldenDailyReport} from '../lib/golden-daily.mjs';
import {summarizeGoldenSignals} from '../lib/golden-engine.mjs';
const sec=s=>Date.parse(s)/1000;
// Synthetic regression fixture based on the reported cross-midnight display issue;
// never stored in or published to the real ledger.
const createdAt=sec('2026-12-14T09:00:00+07:00');
const resolvedAt=sec('2026-12-15T08:00:00+07:00');
const btc={id:'BTCUSDT',category:'Crypto',quote:'USDT',precision:2};
const one={id:'fixture-1',version:'4.6.25',market:'BTCUSDT',mode:'technical-replay',side:'sell',timeframe:'1h',status:'tp',entry:47401.19,entryLow:47390,entryHigh:47410,sl:48279.78,tp:45923.17,exit:45923.17,r:1.5,createdAt,filledAt:createdAt,resolvedAt,expiresAt:createdAt+172800,method:'fixture'};
const two={...one,id:'fixture-2',createdAt:sec('2026-12-14T22:00:00+07:00'),filledAt:sec('2026-12-14T22:00:00+07:00'),resolvedAt:sec('2026-12-15T10:00:00+07:00'),entry:46882.65,entryLow:46880,entryHigh:46890,sl:47337.17,tp:46019.52,exit:46019.52,r:1.2};
const bars=period=>Array.from({length:Math.ceil(48*3600/period)},(_,i)=>({time:createdAt-3600+i*period,end:createdAt-3600+(i+1)*period,open:47000,high:48500,low:45000,close:46000,closed:true}));
for(const period of [300,900,1800,3600,14400]) test(`Both BTC TPs render at recorded exit on ${period}s chart`,()=>{
 const input=[one,two];const original=structuredClone(input);
 const v=signalVisuals(input,{bars:bars(period),period,selectedId:one.id});
 assert.deepEqual(v.labels.map(l=>[l.id,l.x,l.y,l.color]),input.map(s=>[s.id,s.resolvedAt*1000,s.exit,'#22c55e']));
 assert.ok(v.lines.every(l=>l.x1===createdAt*1000&&l.x2===resolvedAt*1000));
 assert.deepEqual(input,original);
});
test('Two completed SIM positions remain two outcomes in daily WIB stats, with true dates on labels',()=>{
 const r=goldenDailyReport([one,two],two.resolvedAt+1,summarizeGoldenSignals,'technical-replay',['1h']);
 assert.equal(r.days['2026-12-15'].outcomes.takeProfits,2);
 assert.equal(r.days['2026-12-15'].outcomes.winRate,100);
 assert.match(goldenResultLabel(one,btc),/SIM · v4\.6\.25\nSelesai 15\/12\/2026 08:00 WIB/);
 assert.match(goldenResultLabel(two,btc),/Selesai 15\/12\/2026 10:00 WIB/);
});
test('BTC SL and CUT use actual exit time and prices; LIVE provenance stays LIVE',()=>{
 for(const status of ['sl','cut']){const signal={...one,status,mode:'live',exit:48000,r:-1};const v=signalVisuals([signal],{bars:bars(3600),period:3600});assert.equal(v.labels[0].x,resolvedAt*1000);assert.equal(v.labels[0].y,48000);assert.match(goldenResultLabel(signal,btc),/LIVE.*\nSelesai 15\/12\/2026/);}
});
test('Open BTC setup stays anchored to issue, and old exit outside loaded candles is not relocated',()=>{
 const p={...one,status:'pending',resolvedAt:null};assert.equal(goldenLabelTime(p,bars(3600),3600),createdAt);
 assert.equal(goldenLabelTime({...one,resolvedAt:createdAt+200000},bars(3600),3600),null);
});
test('Gold chart placement and existing completion text are preserved',()=>{
 const s={...one,market:'XAUUSD'};assert.equal(goldenLabelTime(s,bars(3600),3600),createdAt);
 assert.match(goldenResultLabel(s,{...btc,id:'XAUUSD'}),/Selesai 15\/12\/2026/);
});
test('Eye toggle is a persisted chart preference independent of the scanning switch',()=>{
 const source=readFileSync(new URL('../components/terminal.tsx',import.meta.url),'utf8');
 assert.match(source,/usePersisted\("golden-chart-visible-v1", true\)/);
 assert.match(source,/const showGolden = goldenMarket && goldenEnabled && goldenChartVisible;/);
 assert.match(source,/const goldenRunning=ready&&goldenReady&&costsReady&&profilesReady&&goldenEnabled;/);
 assert.equal((source.match(/onClick=\{\(\) => setGoldenChartVisible\(v => !v\)\}/g)||[]).length,2);
 assert.match(source,/showSignals \? \[\.\.\.indicatorState\.rendered, goldenRendered\] : indicatorState\.rendered/);
 assert.deepEqual(signalVisuals([one],{bars:bars(3600),period:3600,enabled:false,selectedId:one.id}),{labels:[],lines:[],boxes:[],tables:[],shapes:[]});
});
