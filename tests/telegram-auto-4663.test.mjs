import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publishFx,signalCandidates} from '../server/telegram-fx.mjs';
import {afterMarketCommit} from '../server/market-fx-notify.mjs';
Object.assign(process.env,{ORLENA_CHAT_ID:'-100111',ORLENA_FX_CHAT_ID:'-100222',ORLENA_TOKEN:'fixture'});
const now=Math.floor(Date.now()/1000);
const sim={id:'sim',market:'XAUUSD',mode:'technical-replay',status:'active',side:'buy',timeframe:'5m',filledAt:now-3600,sharedAt:now-2400,entry:3600,tp:3605,sl:3597};
const feed={at:now,rows:[sim]};
function fixture(){
 const sent=[],keys=new Set();
 const sql=async (parts,...values)=>{
  const q=parts.join('?');
  if(q.includes('sc_bot_config'))return [{enabled:true}];
  if(q.includes('WITH latest'))return [];
  if(q.includes('SELECT original.delivery_key'))return [];
  if(q.includes('INSERT INTO sc_telegram_delivery')){
   const key=values.join(':');if(keys.has(key))return [];
   keys.add(key);return [{state:'sending'}];
  }
  if(q.includes('UPDATE sc_telegram_delivery'))return [];
  throw Error('Unexpected SQL');
 };
 return {sql,sent,api:async(method,body)=>{sent.push({method,body});return {message_id:222}}};
}
test('same public SIM as website is sent once despite older activation; LIVE remains supported',async()=>{
 const {sql,api,sent}=fixture();
 const live={...sim,id:'live',mode:'live'};
 assert.deepEqual(signalCandidates({rows:[sim,live]},now),[sim,live]);
 await Promise.all([publishFx(sql,feed,api,now),publishFx(sql,feed,api,now)]);
 assert.equal(sent.length,1);assert.match(sent[0].body.text,/SIM \(simulasi OHLC\)/);
 assert.equal(sent[0].body.chat_id,'-100222');
 await publishFx(sql,{at:now,rows:[live]},api,now);
 assert.equal(sent.length,2);assert.match(sent[1].body.text,/LIVE/);
});
test('expired snapshots, pending, member-only unshared and future signals cannot send entries',async()=>{
 const {sql,api,sent}=fixture();
 let r=await publishFx(sql,{...feed,at:now-151},api,now);
 assert.equal(r.reason,'stale_feed');
 assert.equal(signalCandidates({rows:[{...sim,status:'pending'},{...sim,sharedAt:undefined},{...sim,filledAt:now+1},{...sim,status:'tp'}]},now).length,0);
 assert.equal(sent.length,0);
});
test('successful commit schedules publishing after the response; public snapshot only, no network in test',async()=>{
 const {sql,api,sent}=fixture(),jobs=[];
 const notify=afterMarketCommit(sql,fn=>jobs.push(fn),api);
 notify(feed);assert.equal(jobs.length,1);assert.equal(sent.length,0);
 await jobs[0]();assert.equal(sent.length,1);
});
test('both member and nonmember routes hook the winning commit; workflow and authenticated backup are connected',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 for(const route of ['app/api/market/route.ts','app/api/signals/route.ts'])
  assert.match(read(route),/afterMarketCommit\(sql,after,telegram\)/);
 assert.match(read('server/market-board.mjs'),/if\(result.length&&onCommitted\).*onCommitted\(next.public_feed\)/);
 assert.match(read('.github/workflows/simplecuan-signals.yml'),/api\/telegram-fx/);
 assert.match(read('app/api/telegram-fx/route.ts'),/timingSafeEqual/);
});
