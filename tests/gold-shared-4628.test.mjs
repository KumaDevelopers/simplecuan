import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {goldActivityIssue,goldReclaim} from '../lib/gold-reclaim.mjs';
import {backfill,replayGoldWindows} from '../server/gold-replay.mjs';
import {calculate} from '../server/golden-shared.mjs';
import {supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';

const bars=Array.from({length:70},(_,i)=>({time:i*300,end:(i+1)*300,open:100,low:99,close:101,high:102,volume:100,closed:true}));
test('Gold continuation uses only previous volume, leaves BTC and hidden reverse alone',()=>{
 const signal={market:'XAUUSD',method:'gold-leg-retest',side:'buy',timeframe:'5m'};
 const rows=structuredClone(bars);
 rows[55].volume=50;
 assert.match(goldActivityIssue(signal,rows,55),/volume/);
 assert.equal(goldActivityIssue({...signal,market:'BTCUSDT'},rows,55),null);
 assert.equal(goldActivityIssue({...signal,reverseAtActivation:true},rows,55),null);
 const values=rows.map(()=>({fast:100,atr:3,trend:1}));
 const pattern=goldReclaim(rows,values,55);
 assert.equal(pattern.length,1);
 rows[56].high=500;
 assert.deepEqual(goldReclaim(rows,values,55),pattern);
 rows[55].closed=false;
 assert.deepEqual(goldReclaim(rows,values,55),[]);
});
test('history pagination skips overlapping and unclosed bars and stops on no progress',async()=>{
 const result=await backfill('5m',bars.slice(60),70,async()=>[...bars.slice(0,65),{...bars[0],closed:false}]);
 assert.deepEqual(result,bars);
 assert.deepEqual(await backfill('5m',bars.slice(60),70,async()=>{throw Error('offline')}),bars.slice(60));
});
test('previous session minute tail does not mask current session M5 when minutes are missing',()=>{
 const frames={'1m':[{time:86100,end:86160,closed:true}],'5m':bars.map(b=>({...b,time:b.time+86400,end:b.end+86400}))};
 const times=[];
 replayGoldWindows({asOf:108000,frames,options:{}},x=>{
   times.push(x.asOf);
   assert.equal(x.frames['1m'].length,0);
   assert.ok(x.frames['5m'].every(b=>b.end<=x.asOf));
   return {evaluatedAt:x.asOf,signals:[]};
 });
 assert.equal(times.at(-1),108000);
});
test('Gold switches replay once, preserves earlier server ledger and version compatibility',()=>{
 const d=JSON.parse(fs.readFileSync('tests/fixtures/trend/XAUUSD-1797006422.json'));
 const prior={report:{signals:[]},replayReport:{version:'4.6.16',signals:[{id:'old',status:'sl'}],evaluatedAt:d.asOf-60}};
 const a=calculate('XAUUSD',prior,d.frames,null,[],d.asOf);
 assert.equal(a.replayReport.version,'4.6.40');
 assert.deepEqual(a.previousGoldSim.signals,prior.replayReport.signals);
 assert.ok(!a.replayReport.signals.some(s=>s.id==='old'));
 assert.ok(a.replayReport.signals.length && a.replayReport.signals.every(s=>s.version==='4.6.40'));
 for(const v of ['4.6.16','4.6.25','4.6.28','4.6.29','4.6.35','4.6.36','4.6.37','4.6.38','4.6.39','4.6.40'])assert.ok(supportsGoldenSignalVersion(v));
 const b=calculate('XAUUSD',a,d.frames,null,[],d.asOf+1);
 assert.deepEqual(a.previousGoldSim,b.previousGoldSim);
});
