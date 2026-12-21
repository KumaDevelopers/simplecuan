import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {activeFeed,distribute,day} from '../lib/market-policy.mjs';
import {publishFx,signalCandidates} from '../server/telegram-fx.mjs';
Object.assign(process.env,{ORLENA_CHAT_ID:'-100111',ORLENA_FX_CHAT_ID:'-100222',ORLENA_TOKEN:'mock'});
const now=Date.parse('2026-12-21T16:59:00Z')/1000;
const initial={id:'x1',market:'XAUUSD',mode:'live',side:'sell',timeframe:'15m',engine:'Golden',createdAt:now-800,filledAt:now-150,sharedAt:now-140,score:97,status:'active',entry:3668.59,sl:3674.90,tp:3659};
const key='signal:'+createHash('sha256').update(initial.id).digest('hex');
function fixture(posted=true){
 const claims=new Set(),sent=[];
 async function sql(parts,...values){
  const q=parts.join('?');
  if(q.includes('sc_bot_config'))return [{enabled:true}];
  if(q.includes('WITH latest'))return [];
  if(q.includes('SELECT original.delivery_key')){
   assert.equal(values[0],'-100222');
   assert.ok(JSON.parse(values[1]).includes(key));
   return posted?[{delivery_key:key,message_id:'813'}]:[];
  }
  if(q.includes('INSERT INTO sc_telegram_delivery')){
   if(claims.has(values[1]))return [];
   claims.add(values[1]);return [{state:'sending'}];
  }
  if(q.includes('UPDATE sc_telegram_delivery'))return [];
  throw Error(q);
 }
 const api=async(method,b)=>{assert.equal(method,'sendMessage');sent.push(b);return {message_id:814}};
 return {sql,api,sent};
}
for(const [status,pips,label] of [['tp',95.9,'TP'],['sl',-63.1,'SL'],['cut',12.3,'CUT PROFIT'],['cut',-8.4,'CUT LOSS'],['cut',0,'BE']]){
 test('previous public activation becomes '+label+' on web and replies once',async()=>{
  const result={...initial,status,pips,r:Math.sign(pips),resolvedAt:now};
  const feed=activeFeed(distribute([initial],[result],now));
  assert.equal(feed.rows.length,1);assert.equal(feed.net,pips);
  assert.equal(signalCandidates(feed,now).length,0);
  const {api,sql,sent}=fixture();
  await Promise.all([publishFx(sql,feed,api,now),publishFx(sql,feed,api,now)]);
  assert.equal(sent.length,1);assert.equal(sent[0].chat_id,'-100222');
  assert.deepEqual(sent[0].reply_parameters,{message_id:813,allow_sending_without_reply:false});
  assert.ok(sent[0].text.includes(label+' • '+(pips>0?'+':'')+pips+' pips'));
 });
}
test('no message when the original was not delivered',async()=>{
 const {api,sql,sent}=fixture(false);
 await publishFx(sql,{rows:[{...initial,status:'tp',pips:12,resolvedAt:now}]},api,now);
 assert.equal(sent.length,0);
});
test('midnight WIB resets public results but FX can still reply to last night',async()=>{
 const end={...initial,status:'tp',pips:12,resolvedAt:now};
 const f=distribute([initial],[end],now+120);
 const feed=activeFeed({...f,fxOutcomes:f.rows});
 assert.equal(feed.net,0);assert.equal(feed.rows.length,0);assert.notEqual(day(now),feed.day);
 const {api,sql,sent}=fixture();
 await publishFx(sql,feed,api,now+120);
 assert.equal(sent.length,1);
});
test('unpublished or unresolved records never become a free result',()=>{
 const rows=[{...initial,status:'tp',resolvedAt:now,pips:12},{...initial,id:'y',status:'unresolved'}];
 assert.deepEqual(distribute([],rows,now).rows,[]);
});
