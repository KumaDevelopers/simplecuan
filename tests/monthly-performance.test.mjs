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
