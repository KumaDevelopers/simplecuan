import test from 'node:test';
import assert from 'node:assert/strict';
import {day,resultName,totals} from '../lib/market-policy.mjs';
import {counters,combineStats} from '../lib/market-history.mjs';
test('Net pips decide wins, losses and flat outcomes across LIVE and SIM',()=>{
 const samples=[{status:'cut',pips:-1,r:.1,mode:'live'},{status:'cut',pips:.3,r:-1,mode:'technical-replay'},{status:'cut',pips:0,r:1},{status:'active',pips:2},{status:'unresolved',pips:-9}];
 assert.deepEqual(samples.slice(0,3).map(resultName),['Cut loss','Cut profit','BE']);
 const t=totals(samples);
 assert.deepEqual([t.wr,t.n,t.cp,t.cl,t.net],[33.3,3,1,1,-.7]);
 assert.equal(counters(samples).wins,1);
});
test('WIB midnight and weighted totals for ten resolved positions',()=>{
 assert.equal(day(Date.parse('2026-12-21T17:00:00Z')/1000-86400),'2026-12-21');
 const parts=[[7.5,10.6,-46.5],[.3,39.5,19.9,-29.9],[18.8,7.2,-28]].map(arr=>counters(arr.map(pips=>({pips,status:pips>0?'cut':'sl'}))));
 const t=combineStats(parts);
 assert.deepEqual([t.wr,t.profit,t.loss,t.net,t.cp,t.sl],[70,103.8,-104.4,-.6,7,3]);
});
import {performance} from '../lib/market-policy.mjs';
test('Latest and previous day agree with pip results',()=>{
 const at=Date.parse('2026-12-22T00:05:00+07:00')/1000;
 const g=performance([{status:'cut',r:1,pips:-.1,resolvedAt:at-600}],at);
 assert.equal(g.days[1].wr,0);
 assert.equal(g.wr,0);
});
