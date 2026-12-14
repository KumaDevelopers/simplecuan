import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {goldScope,collectDays,appendDay,displayGoldHistory} from '../lib/gold-history.mjs';
const initial=JSON.parse(readFileSync('lib/gold-sim-20261214.json'));
const trade=initial.signals.find(s=>s.status==='tp');
const report={market:'XAUUSD',mode:'technical-replay',evaluatedAt:initial.asOf,signals:[],coverage:{}};
test('automatic initial archive is SIM only and includes losses; restore even without current bars',()=>{
 const r=displayGoldHistory(null,[initial]);
 const d=r.daily.days[initial.day].outcomes;
 assert.deepEqual([d.takeProfits,d.cutProfits,d.stopLosses,d.winRate],[5,3,2,80]);
 assert.ok(r.signals.every(s=>s.mode==='technical-replay' && s.market==='XAUUSD'));
 assert.equal(collectDays([{...trade,mode:'live'},{...trade,status:'active'},{...trade,market:'BTCUSDT'}],initial.asOf).length,0);
});
test('new engine and partial replay cannot substitute or duplicate settled results',()=>{
 const altered={...trade,status:'sl',r:-1,version:'9.0'};
 const r=displayGoldHistory({...report,signals:[altered,{...altered,id:'new-sim'}]},[initial]);
 assert.equal(r.signals.length,initial.signals.length);
 assert.equal(r.signals.find(s=>s.id===trade.id).status,'tp');
 assert.equal(appendDay(initial,{...initial,asOf:initial.asOf+10,signals:[altered]}),initial);
 for(const other of [{...report,market:'BTCUSDT'},{...report,mode:'live'}])assert.equal(displayGoldHistory(other,[initial]),other);
});
test('new intraday outcomes append, re-evaluated losses and wins are immutable',()=>{
 const at=trade.resolvedAt;
 const [a]=collectDays([trade],at);
 const b=appendDay(a,{day:a.day,asOf:at+120,signals:[{...trade,status:'sl'},{...trade,id:'later',resolvedAt:at+60,status:'sl',r:-1}]});
 assert.deepEqual(b.signals.map(s=>s.status),['tp','sl']);
 assert.equal(appendDay(b,a),b);
 assert.notEqual(goldScope('src',initial.costs),goldScope('src2',initial.costs));
 assert.notEqual(goldScope('src',initial.costs),goldScope('src',{...initial.costs,spread:1}));
});
