import test from 'node:test';
import assert from 'node:assert/strict';
import {reverseBtcM30} from '../lib/btc-m30-reverse.mjs';
import {advanceGoldenSignal,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
import {processUpdate,telegram} from '../server/orlena.mjs';
const s={id:'a:sell:b',side:'sell',market:'BTCUSDT',timeframe:'30m',status:'pending',entry:46439.97,tp:45780.33,sl:46745.5,createdAt:1800,lastEvaluatedAt:1800,expiresAt:10800,tick:.01,version:'4.6.57'};
test('reverse only BTC M30, old version supported',()=>{
 const r=reverseBtcM30(s);
 assert.deepEqual([r.side,r.tp,r.sl],['buy',47099.61,46134.44]);
 assert.equal(reverseBtcM30(r),r);
 for(const patch of [{timeframe:'5m'},{timeframe:'15m'},{timeframe:'1h'},{market:'XAUUSD'},{status:'active'},{status:'tp'}]){
 const a={...s,...patch};assert.equal(reverseBtcM30(a),a);}
 assert.ok(supportsGoldenSignalVersion('4.6.54'));
});
test('stop waits and executes on correct side in both directions',()=>{
 for(const side of ['sell','buy']){
 const d=side==='sell'?1:-1;
 const r=reverseBtcM30({...s,side,entry:1000,sl:1000+d*100,tp:1000-d*200});
 assert.equal(r.side,d===1?'buy':'sell');
 const bar=(a,b)=>({time:1800,end:3600,closed:true,volume:10,open:1000-d*30,close:1000+d*b,high:Math.max(1000-d*40,1000+d*a),low:Math.min(1000-d*40,1000+d*a)});
 assert.equal(advanceGoldenSignal(r,bar(-5,-10)).status,'pending');
 assert.equal(advanceGoldenSignal(r,bar(10,5)).status,'active');
 assert.equal(advanceGoldenSignal(r,bar(215,210)).status,'tp');
 }
});
Object.assign(process.env,{ORLENA_CHAT_ID:'-100999',ORLENA_FX_CHAT_ID:'-100888',ORLENA_TOKEN:'dummy',ORLENA_USERNAME:'simplecuanbot',ORLENA_WEBHOOK_SECRET:'x'.repeat(40)});
const sql=async()=>[{enabled:true}];
const msg=text=>({update_id:15,message:{message_id:42,chat:{type:'private',id:55},from:{id:55},text}});
test('repairs old subscription and does not publish from menu',async()=>{
 const calls=[];
 await processUpdate(sql,msg('/broadcast'),async (method,b)=>{calls.push([method,b]);return {status:'creator',url:'https://simplecuanid.com/api/orlena',allowed_updates:['message','chat_member']}});
 assert.ok(calls.find(([m])=>m==='setWebhook')[1].allowed_updates.includes('callback_query'));
 assert.ok(!calls.some(([m])=>m==='sendPhoto'));
});
test('direct both reports partial failure independently',async()=>{
 const calls=[];
 await processUpdate(sql,msg('/broadcast both'),async(method,b)=>{
 calls.push([method,b]);if(method==='sendPhoto'&&b.chat_id==='-100888')throw Object.assign(Error(),{status:403});return {status:'creator',message_id:42}});
 assert.equal(calls.filter(([m])=>m==='sendPhoto').length,2);
 assert.match(calls.at(-1)[1].text,/terkirim.*\n.*403/);
});
test('actual Telegram adapter attaches the JPEG with caption',async()=>{
 const old=global.fetch;
 try{
 let request;
 global.fetch=async(url,init)=>{request=init;return Response.json({ok:true,result:{message_id:3}})};
 await telegram('sendPhoto',{photo:'https://simplecuanid.com/telegram/referral-promo.jpg',caption:'poster',chat_id:'-100888'});
 assert.ok(request.body.get('photo').size>100000);
 assert.equal(request.body.get('caption'),'poster');
 }finally{global.fetch=old}
});
