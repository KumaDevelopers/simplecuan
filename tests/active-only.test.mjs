import test from 'node:test';
import assert from 'node:assert/strict';
import {distribute,activeFeed} from '../lib/market-policy.mjs';
import {signalCandidates} from '../server/telegram-fx.mjs';
import {advance,scanPremium} from '../server/premium.mjs';
import {recoverQuarterHours,weekendGap} from '../server/fx-continuity.mjs';
import {board} from '../server/market-board.mjs';
const at=iso=>Date.parse(iso)/1000;
const friday=at('2026-12-18T22:00Z'),sun=at('2026-12-20T22:00Z'),now=sun+900;
const s={id:'gbp',market:'GBPUSD',engine:'Premium',mode:'live',timeframe:'15m',side:'sell',status:'active',entry:1.27828,tp:1.27428,sl:1.28068,score:86,createdAt:friday-18000,validFrom:friday-17100,expiresAt:friday-100,filledAt:friday-900,checked:friday,sharedAt:friday-800};
const candle=(time,step=900)=>({closed:true,time,end:time+step,open:1.2783,high:1.2785,low:1.2779,close:1.2781});
test('legacy pending removed, activation after a long wait becomes public once',()=>{
 const p={...s,status:'pending',filledAt:null,createdAt:now-7200,sharedAt:now-7200,expiresAt:now+900};
 const a={...p,status:'active',filledAt:now-300,fillObservedAt:now};
 assert.deepEqual(distribute([p],[p],now).rows,[]);
 const f=distribute([p],[a],now);
 assert.equal(f.rows[0].sharedAt,now);
 assert.equal(signalCandidates(f,now).length,1);
 assert.equal(distribute(f.rows,[a],now+60).rows[0].sharedAt,now);
 assert.equal(distribute([],[s],now).rows.length,0);
});
test('database cache, page API and Telegram reject every nonactive status',async()=>{
 const rows=['pending','unresolved','expired','cancelled','cut','tp','sl'].map(status=>({...s,status,filledAt:now,sharedAt:now}));
 rows.push({...s,mode:'technical-replay',filledAt:now,sharedAt:now});
 const feed=await board(async ([q])=>q.startsWith('UPDATE')?[]:[{public_feed:{rows}}],'public_feed');
 assert.deepEqual(feed.rows,[]);
 assert.deepEqual(signalCandidates({rows},now),[]);
});
test('closed results retained on the page and in daily net',()=>{
 const a={...s,filledAt:now,sharedAt:now};
 const f=distribute([a],[{...a,status:'tp',resolvedAt:now,r:1,pips:40}],now);
 assert.equal(activeFeed(f).net,40);
 assert.equal(activeFeed(f).rows[0].pips,40);
});
test('weekend respects DST and never bridges a missing trading interval',()=>{
 assert.ok(weekendGap(friday,sun));
 assert.ok(weekendGap(at('2026-03-06T22:00Z'),at('2026-03-08T21:00Z')));
 assert.ok(!weekendGap(friday-900,sun));
 assert.ok(!weekendGap(friday,sun+900));
 assert.equal(advance(s,[candle(sun)]).checked,now);
 assert.equal(advance(s,[candle(sun+900)]).status,'unresolved');
 const gap=advance(s,[{...candle(sun),open:1.282,high:1.283}]);
 assert.equal(gap.status,'sl');assert.equal(gap.exit,1.282);
 assert.equal(advance({...s,status:'pending',filledAt:null},[candle(sun)]).status,'expired');
});
test('M15 recovery requires three distinct closed M5 bars',async()=>{
 const missing={...s,checked:sun};
 const fine=[0,300,600].map(n=>candle(sun+n,300));
 for(const [raw,count] of [[fine,2],[fine.slice(1),1],[[fine[0],fine[0],fine[2]],1]]){
 const bars=await recoverQuarterHours('GBPUSD',[candle(now)],[missing],now+900,async()=>raw);
 assert.equal(bars.length,count);
 }
});
test('legacy unresolved GBPUSD resumes only with verified evidence',async()=>{
 const old={...s,status:'unresolved',resolvedAt:sun};
 const result=await scanPremium({rows:[old]},now,async()=>[candle(friday-900),candle(sun)]);
 const row=result.rows.find(x=>x.id===s.id);
 assert.equal(row.status,'active');assert.equal(row.checked,now);assert.equal(row.resolvedAt,undefined);
 assert.equal(distribute([],[row],now).rows.length,0);
});
