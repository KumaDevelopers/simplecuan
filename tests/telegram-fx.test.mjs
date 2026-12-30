import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fxRoom,signalCandidates,publishFx,promoCaption,promoPhoto} from '../server/telegram-fx.mjs';
import {processUpdate} from '../server/orlena.mjs';
Object.assign(process.env,{ORLENA_CHAT_ID:'-100999',ORLENA_FX_CHAT_ID:'-100888',ORLENA_TOKEN:'dummy',ORLENA_USERNAME:'SimpleCuanBot'});
const now=Math.floor(Date.now()/1000);
const sample={id:'public-one',mode:'live',status:'active',filledAt:now,side:'buy',entry:1.1,tp:1.2,sl:1.0,sharedAt:now,market:'EURUSD',timeframe:'1h'};
const config={enabled:true};
function fixture(){
 const delivered=new Set(),calls=[],queries=[];
 const sql=async(parts,...values)=>{
  const q=parts.join('?');queries.push(q);
  if(q.includes('sc_bot_config'))return [config];
  if(q.includes('WITH latest'))return [{id:'1',title:'<CPI>',analysis:'A & B',bias:'usd_up',release_at:new Date().toISOString()}];
  if(q.includes('INSERT INTO sc_telegram_delivery')){
   const key=values.join(':');
   if(delivered.has(key))return [];
   delivered.add(key);return [{state:'sending'}];
  }
  if(q.includes('UPDATE sc_telegram_delivery'))return [];
  throw Error(q);
 };
 return {sql,calls,queries,api:async(method,body)=>{calls.push([method,body]);return method==='getChatMember'?{status:'creator'}:{message_id:123};}};
}
test('FX must be a different Telegram supergroup/channel ID',()=>{
 assert.equal(fxRoom(),'-100888');
 process.env.ORLENA_FX_CHAT_ID='-100999';assert.equal(fxRoom(),'');
 process.env.ORLENA_FX_CHAT_ID='-100888';
});
test('selects active public LIVE and SIM even after ten minutes',()=>{
 assert.deepEqual(signalCandidates({rows:[sample,{...sample,id:'sim',mode:'technical-replay',filledAt:now-900,sharedAt:now-601},{...sample,mode:'sim'},{...sample,sharedAt:undefined},{...sample,status:'sl'},{...sample,status:'pending',expiresAt:now-1}]},now),[sample,{...sample,id:'sim',mode:'technical-replay',filledAt:now-900,sharedAt:now-601}]);
});
test('FX sends each public release once, with escaped prediction HTML',async()=>{
 const {sql,calls,queries,api}=fixture();
 await publishFx(sql,{rows:[sample]},api,now);
 await publishFx(sql,{rows:[sample]},api,now);
 const sent=calls.filter(([m])=>m==='sendMessage');
 assert.equal(sent.length,2);
 assert.ok(sent.every(([,b])=>b.chat_id==='-100888'));
 assert.match(sent[1][1].text,/&lt;CPI&gt;/);
 assert.match(sent[1][1].text,/A &amp; B/);
 assert.ok(queries.some(q=>q.includes("audience='public'")&&q.includes('reveal_at<=now()')));
});
const command={update_id:1,message:{chat:{id:42,type:'private'},from:{id:42},text:'/broaadcast'}};
const callback={update_id:2,callback_query:{id:'cb',data:'scpromo:both',from:{id:42},message:{chat:{id:42,type:'private'},message_id:11,date:now}}};
test('admin typo alias shows both targets, then per-target one-shot image + caption',async()=>{
 const {sql,api,calls}=fixture();
 await processUpdate(sql,command,api);
 assert.match(JSON.stringify(calls.at(-1)),/SimpleCuan FX/);
 await processUpdate(sql,callback,api);
 await processUpdate(sql,{...callback,update_id:3},api);
 const photos=calls.filter(([m])=>m==='sendPhoto');
 assert.deepEqual(photos.map(([,b])=>b.chat_id),['-100999','-100888']);
 assert.ok(photos.every(([,b])=>b.photo===promoPhoto&&b.caption===promoCaption&&b.parse_mode==='HTML'));
 assert.ok(promoCaption.replace(/<[^>]+>/g,'').length<=1024);
});
test('non-admin and group callback cannot broadcast',async()=>{
 const {sql,calls}=fixture();
 const api=async(method,body)=>{calls.push([method,body]);return {status:'member'};};
 await processUpdate(sql,command,api);
 await processUpdate(sql,callback,api);
 await processUpdate(sql,{...callback,callback_query:{...callback.callback_query,message:{chat:{id:-100999,type:'supergroup'}}}},api);
 assert.ok(!calls.some(([m])=>m==='sendPhoto'));
});
test('foreign FX membership cannot modify referral balances',async()=>{
 const {sql,calls,api}=fixture();
 await processUpdate(sql,{update_id:6,chat_member:{chat:{id:-100888},old_chat_member:{status:'left'},new_chat_member:{status:'member',user:{id:4}}}},api);
 assert.equal(calls.length,0);
});
test('authorized group admin can discover the FX ID without disabling webhook',async()=>{
 const {sql,calls,api}=fixture();
 await processUpdate(sql,{update_id:9,message:{chat:{id:-100888,type:'supergroup',title:'SimpleCuan FX'},from:{id:42},text:'/fxid@SimpleCuanBot'}},api);
 assert.equal(calls.at(-1)[1].chat_id,42);
 assert.match(calls.at(-1)[1].text,/-100888/);
});

test('public corrections edit the stored ID only, even on failure or missing ID',async()=>{
 const {syncNews}=await import('../server/telegram-fx.mjs');
 const calls=[];
 const original={id:42,title:'[EUR] CPI',bias:'usd_down',job:'rejected',revision:2,delivery:'sent',message_id:'777'};
 const sql=async(parts)=>{
  const q=parts.join('?');
  if(q.includes('sc_bot_config'))return [config];
  if(q.includes('WITH latest')){
   assert.match(q,/p.audience='public' AND p.deleted_at IS NULL AND .*reveal_at<=now/);
   return [original,{...original,id:43,message_id:null},{...original,id:44,delivery:null}];
  }
  assert.match(q,/UPDATE sc_telegram_delivery/);
  return [];
 };
 for(const fail of [false,true]){
  const result=await syncNews(sql,async(method,body)=>{
   calls.push(method);
   assert.equal(body.message_id,777);
   assert.match(body.text,/Bad for EUR/);
   if(fail)throw Error('Telegram unavailable');
  });
  assert.deepEqual(result,[fail?'rejected':'edited','unknown','unknown']);
 }
 assert.deepEqual(calls,['editMessageText','editMessageText']);
});
test('all due public predictions are delivered, even with stale prices',async()=>{
 const {sql,api,calls}=fixture();
 const db=async(parts,...args)=>parts.join('?').includes('WITH latest')?
  [12,13].map(id=>({id,title:'CPI',bias:'mixed',job:'sending',revision:1})):sql(parts,...args);
 await publishFx(db,null,api);
 assert.deepEqual(calls.map(c=>c[0]),['sendMessage','sendMessage']);
});

test('FOMC formatting updates only the existing post',async()=>{
 const {predictionMessage,refreshFomcFormat}=await import('../server/telegram-fx.mjs');
 const p={title:'[USD] FOMC Minutes',bias:'usd_down',message_id:'71'};
 assert.match(predictionMessage(p),/Bad for USD\n🟢 Good for Gold/);
 assert.match(predictionMessage({...p,bias:'usd_up'}),/Good for USD\n🔴 Bad for Gold/);
 const mix=predictionMessage({...p,bias:'mixed'});
 assert.match(mix,/Arah : Mix Data/);
 assert.doesNotMatch(mix,/for Gold|for USD/);
 const calls=[];
 const sql=async()=>[p];
 assert.equal(await refreshFomcFormat(sql,async(m,b)=>calls.push([m,b.message_id])),'edited');
 assert.deepEqual(calls,[['editMessageText',71]]);
});
