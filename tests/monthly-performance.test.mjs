import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyPerformance,rollup} from '../lib/monthly-performance.mjs';
import {firstTime} from '../lib/market-december.mjs';
test('December WIB includes only closed outcomes, prefers LIVE, and weights wins',()=>{
 const s={market:'BTCUSDT',createdAt:firstTime,resolvedAt:firstTime+5,status:'tp',pips:12,mode:'technical-replay'};
 const rows=[{...s,id:'gm3-sim:x'},{...s,id:'gm3:x',mode:'live',status:'sl',pips:-2},{...s,id:'old',createdAt:firstTime-1},{...s,id:'open',status:'active'},{...s,id:'future',resolvedAt:firstTime+60}];
 const list=monthlyPerformance(rows,[{market:'XAUUSD',date:'2026-12-01',basis:'resolvedAt',n:3,wins:3,tp:3}],'2026-12',firstTime+10);
 assert.equal(list.length,13);assert.deepEqual(rollup(list),{n:4,wins:3,wr:75});
 assert.equal(list.find(x=>x.market==='BTCUSDT').sl,1);
 assert.equal(rollup(monthlyPerformance(rows,[],'2026-11',firstTime+30)).wr,null);
});
import december from '../lib/replay-dec.json' with {type:'json'};
import {byId} from '../lib/instruments.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {signalVisuals} from '../lib/golden-display.mjs';
test('December comparison and chart share unique settled positions, including archived gold',()=>{
 const at=1798608580;
 const stats=monthlyPerformance(december,[],'2026-12',at);
 const gold=stats.find(x=>x.market==='XAUUSD');
 assert.deepEqual([gold.n,gold.wins],[61,39]);
 assert.equal(rollup(stats).n,december.length);
 const bars=Array.from({length:744},(_,i)=>({time:firstTime+i*3600,end:firstTime+(i+1)*3600,closed:true}));
 assert.equal(signalVisuals(december,{bars,period:3600,asOf:at}).labels.length,december.length);
 for(const row of december){
  assert.equal(row.mode,'technical-replay');
  assert.equal(goldenRealizedAmount(row,byId[row.market]).value,row.pips);
 }
});
import {performanceRows} from '../lib/monthly-performance.mjs';
import {combineStats,counters} from '../lib/market-history.mjs';
test('December benchmark never double counts recorded outcomes or removes open orders',()=>{
 const active={status:'active',id:'new'};
 const next={id:'next',market:'XAUUSD',createdAt:1798700000,status:'tp',pips:3,resolvedAt:Date.parse('2027-01-01T00:00:00+07:00')/1000};
 const rows=performanceRows([...december,active,next],december);
 assert.ok(rows.includes(active)&&rows.includes(next));
 const t=combineStats([counters(rows.filter(s=>s!==next))]);
 assert.deepEqual([t.n,t.wins,t.net],[270,184,5928.6]);
});
test('Two afternoon Gold TPs and other markets update once across refreshes',()=>{
 const end=1798608580;
 const trade=(market,id)=>({market,id,createdAt:end+1,resolvedAt:end+3600,status:'tp',pips:10,mode:'live'});
 const a=trade('XAUUSD','a'),b=trade('XAUUSD','b'),fx=trade('EURUSD','c');
 const rows=performanceRows([a,b,a,fx],december,end+4000);
 const list=monthlyPerformance(rows,[],'2026-12',end+4000);
 assert.equal(rollup(list).n,273);
 assert.equal(list.find(x=>x.market==='XAUUSD').tp,18);
 const daily=counters(rows.filter(s=>s.market==='XAUUSD'&&s.resolvedAt>=1798563600));
 assert.deepEqual([daily.n,daily.wins,daily.tp,daily.sl],[3,2,2,1]);
});
