import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aggregateBars} from '../lib/instruments.mjs';
import {calculate} from '../server/golden-shared.mjs';
import {chartTotals} from '../lib/day21.mjs';
import {currentRows} from '../lib/golden-combined.mjs';
import {compact} from '../server/market-board.mjs';
import {totals} from '../lib/market-policy.mjs';

// Shift fixture timestamps by four weeks solely to exercise December retention.
for(const id of ['ETHUSDT','SOLUSDT','XRPUSDT'])test(id+' refreshes old SIM once and keeps chart and board aligned',()=>{
 const frames={},offset=28*86400;
 let at=0;
 for(const tf of ['5m','15m','1h','4h','1d']){
  const file=new URL('../server/snapshots/'+id+'-'+tf+'.json',import.meta.url);
  const x=JSON.parse(readFileSync(file));
  frames[tf]=x.bars.map(b=>({...b,time:b.time+offset,end:b.end+offset}));
  at=Math.max(at,Math.floor(x.updated/1000)+offset);
 }
 frames['30m']=aggregateBars(frames['15m'],'30m');
 frames['1w']=aggregateBars(frames['1d'],'1w');
 const run=prior=>calculate(id,prior,frames,null,[],at);
 const fresh=run(null);
 const old=structuredClone(fresh);
 delete old.pairHistoryRevision;
 const s=old.replayReport.signals.find(x=>['sl','tp'].includes(x.status));
 assert.ok(s);
 s.r=-999;
 old.replayReport.signals.push({...s,id:'obsolete'},{...s,id:'outside',sourceClosedAt:1});
 const updated=run(old);
 assert.deepEqual(updated.report.signals,fresh.report.signals);
 assert.equal(updated.pairHistoryRevision,1);
 for(const data of [updated,run(updated)]){
  const sim=data.replayReport.signals;
  assert.ok(sim.some(x=>x.id==='outside'));
  assert.ok(!sim.some(x=>x.id==='obsolete'));
  assert.equal(sim.find(x=>x.id===s.id)?.r,fresh.replayReport.signals.find(x=>x.id===s.id).r);
  const a=chartTotals(currentRows({...data,signals:data.report.signals}),data.market);
  const b=totals(compact(data).rows);
  assert.ok(a.n>0);
  assert.deepEqual([a.wr,a.n,a.net],[b.wr,b.n,b.net]);
 }
});

import {decemberBooks} from '../server/pair-december.mjs';
import {byId} from '../lib/instruments.mjs';
for(const [id,expected] of Object.entries({ETHUSDT:[4,6,66.7],SOLUSDT:[4,5,80],XRPUSDT:[6,11,54.5]})){
 test(id+' December diagnostic reconciles with the visible ledger',()=>{
  const {signals,at}=decemberBooks[id];
  assert.ok(signals.every(s=>s.market===id&&s.mode==='technical-replay'&&s.createdAt<=at));
  const data={market:byId[id],updatedAt:at,signals:[],report:{signals:[]},replayReport:{signals}};
  const t=chartTotals(currentRows(data),data.market);
  assert.deepEqual([t.wins,t.n,t.wr],expected);
  const b=totals(compact(data).rows);
  assert.deepEqual([b.wr,b.n,b.net],[t.wr,t.n,t.net]);
 });
}
