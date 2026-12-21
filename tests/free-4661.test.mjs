import test from 'node:test';
import assert from 'node:assert/strict';
import {activeFeed,distribute} from '../lib/market-policy.mjs';
import {board} from '../server/market-board.mjs';
import {bucketTime} from '../lib/instruments.mjs';
import {signalCandidates} from '../server/telegram-fx.mjs';
const t=Date.parse('2026-12-21T07:30:00Z')/1000;
const live={id:'l',market:'BTCUSDT',engine:'Golden',mode:'live',score:90,status:'active',createdAt:t-3600,filledAt:t-1200,side:'buy',entry:42000,tp:42500,sl:41800};
const sim={...live,id:'s',mode:'technical-replay',score:99};
test('SIM older than three minutes can take the slot, then LIVE; SIM is eligible for Telegram',()=>{
 const first=distribute([],[live,sim],t);
 assert.deepEqual(first.rows.map(s=>s.id),['s']);
 assert.equal(first.rows[0].sharedAt,t);
 assert.equal(signalCandidates(first,t)[0].id,sim.id);
 const loss={...sim,status:'sl',pips:-20,resolvedAt:t+60,r:-1};
 const second=distribute(first.rows,[live,loss],t+60);
 assert.equal(second.net,-20);
 assert.deepEqual(activeFeed(second).rows.map(s=>s.id),['l','s']);
 const third=distribute(second.rows,[{...loss,pips:25},{...live,status:'cut',pips:-5,resolvedAt:t+120,r:-0.2}],t+120);
 assert.equal(third.net,-25);
 assert.equal(activeFeed(third).rows.length,2);
});
test('LIVE to SIM, combined cap, day reset and no retroactive wins',()=>{
 const first=distribute([],[live],t);
 const second=distribute(first.rows,[sim,{...live,status:'tp',pips:30,resolvedAt:t+60}],t+60);
 assert.equal(second.rows[0].id,'s');
 const end={...sim,status:'cut',pips:20,resolvedAt:t+120};
 const final=distribute(second.rows,[end,{...live,id:'new'}],t+120);
 assert.equal(final.net,50);assert.equal(final.remaining,0);assert.equal(final.rows.length,2);
 assert.equal(distribute([],[end],t+120).rows.length,0);
 assert.equal(activeFeed(distribute(final.rows,[],t+86400)).rows.length,0);
});
test('held, stale market, pending, future activation, past day and unknown modes remain private',()=>{
 for(const change of [{directionHeld:true},{status:'pending'},{filledAt:t+1},{filledAt:null},{filledAt:t-86400,createdAt:t-87000},{mode:'other'}])
  assert.equal(distribute([],[{...sim,...change}],t).rows.length,0);
 assert.equal(distribute([],[sim],t,['BTCUSDT']).rows.length,0);
});
test('scheduled HTTP caller can claim a stalled external worker without any member request',async()=>{
 const old=process.env.GOLDEN_EXTERNAL_WORKER;
 process.env.GOLDEN_EXTERNAL_WORKER='1';
 try{
  let claims=0;
  const db=async ([q],token,normal)=>{
   if(q.startsWith('UPDATE')){claims++;assert.equal(normal,false);return []}
   return [{public_feed:{rows:[]}}];
  };
  await board(db,'public_feed');assert.equal(claims,0);
  await board(db,'public_feed',false,true);assert.equal(claims,1);
 }finally{if(old===undefined)delete process.env.GOLDEN_EXTERNAL_WORKER;else process.env.GOLDEN_EXTERNAL_WORKER=old}
});
test('worker persists SIM loss before archiving and retries archive on failure',async()=>{
 const now=Math.floor(Date.now()/1000);
 const a={...sim,createdAt:now-1200,filledAt:now-600,sharedAt:now-500};
 const closed={...a,status:'sl',resolvedAt:now-1,pips:-20,r:-1};
 let checkpoint={fx:{slot:bucketTime(now,'15m'),diagnostics:{},rows:[],backfill:{done:true}},
 golden:{BTCUSDT:{at:now,revision:2,rows:[closed]}},free:[a]};
 let fail=true,archived=0;
 const db=async ([q],...values)=>{
  if(q.startsWith('UPDATE sc_market_board SET owner_id='))return [{checkpoint}];
  if(q.startsWith('SELECT revision'))return [{revision:2,failed:false}];
  if(q.startsWith('WITH saved')){checkpoint=JSON.parse(values[0]);return [{id:1}]}
  if(q.startsWith('CREATE TABLE')){if(fail)throw Error('fixture');return []}
  if(q.startsWith('WITH archived')){archived=JSON.parse(values[0]).length;return []}
  throw Error(q);
 };
 const feed=await board(db,'public_feed',true);
 assert.equal(feed.rows[0].pips,-20);assert.equal(checkpoint.freePending.length,1);
 fail=false;await board(db,'public_feed',true);assert.equal(archived,1);
});
