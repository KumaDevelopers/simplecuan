import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validSecret,ready,codeFor,processUpdate,member} from '../server/orlena.mjs';
Object.assign(process.env,{ORLENA_USERNAME:'OrlenaBot',ORLENA_CHAT_ID:'-100999',ORLENA_TOKEN:'dummy',ORLENA_CODE_KEY:'c'.repeat(48),ORLENA_WEBHOOK_SECRET:'a'.repeat(48)});
test('webhook secret, deterministic re-delivery, unique SCID format',()=>{
 assert.ok(ready());assert.ok(validSecret('a'.repeat(48)));
 assert.ok(!validSecret('fake')&&!validSecret(null));
 assert.match(codeFor('1'),/^SCID-[A-F0-9]{6}(-[A-F0-9]{6}){3}$/);
 assert.equal(codeFor('1'),codeFor('1'));assert.notEqual(codeFor('1'),codeFor('2'));
});
test('restricted users count only if still members',()=>{
 assert.equal(member({status:'restricted',is_member:false}),false);
 assert.equal(member({status:'restricted',is_member:true}),true);
 assert.equal(member({status:'kicked'}),false);
});
const chat={id:-100999,type:'supergroup'};
const message=(text,room=chat)=>({update_id:1,message:{chat:room,text,from:{id:33,first_name:'A'},reply_to_message:{message_id:30,from:{id:44}}}});
const config={enabled:true,referrals:true,moderation:true,target:5,rules:'Aturan grup',intro:'Halo {nama}',reward:'Selamat {nama}!',welcome_on:true,welcome:'Hai {nama}',button:'Buka',url:'https://simplecuanid.com'};
const sql=async(parts)=>[parts[0].includes('sc_bot_issue')?{id:'123'}:config];
test('private delivery failure never sends the code in a group',async()=>{
 const group=[];
 await processUpdate(sql,message('/redeem'),async(method,body)=>{
  if(method==='getChatMember')return {status:'member'};
  if(body.chat_id===33)throw Object.assign(Error(),{status:403});
  group.push(body);
 });
 assert.equal(group.length,1);assert.ok(!JSON.stringify(group).includes('SCID-'));
 assert.match(group[0].text,/Start/);
});
test('reject foreign chats and mentions, admins protected from moderation',async()=>{
 const calls=[];
 const api=async(method)=>{calls.push(method);return {status:'creator'}};
 await processUpdate(sql,message('/ban',{id:-123}),api);
 await processUpdate(sql,message('/kick@OtherBot'),api);
 assert.equal(calls.length,0);
 await processUpdate(sql,message('/ban'),api);
 assert.ok(!calls.includes('banChatMember'));
});
test('mute by authorized admin and join welcome with buttons',async()=>{
 const calls=[];
 const api=async(method,body)=>{calls.push([method,body]);return {status:body.user_id===33?'creator':'member'}};
 await processUpdate(sql,message('/mute 30'),api);
 assert.equal(calls.at(-2)[0],'restrictChatMember');
 assert.equal(calls.at(-2)[1].permissions.can_send_messages,false);
 await processUpdate(async parts=>[parts[0].includes('sc_bot_join')?{fresh:true}:config],{update_id:5,chat_member:{chat,old_chat_member:{status:'left'},new_chat_member:{status:'member',user:{id:4,first_name:'Budi'}}}},api);
 assert.equal(calls.at(-1)[1].text,'Hai Budi');
 assert.equal(calls.at(-1)[1].reply_markup.inline_keyboard.length,2);
});
test('successful member commands have no group reply and private URLs stay private',async()=>{
 for(const cmd of ['/invite','/redeem','/status','/rules','/help','/start']){
  const calls=[];
  const db=async parts=>[parts[0].includes('sc_bot_issue')?{id:'123'}:parts[0].includes('SELECT link')?{link:'https://t.me/+secret'}:parts[0].includes('count(*)')?{n:5}:config];
  const api=async(method,body)=>{calls.push([method,body]);return {status:'member'}};
  await processUpdate(db,message(cmd),api);
  const sent=calls.filter(([method])=>method==='sendMessage');
  assert.equal(sent.length,1,cmd);
  assert.equal(sent[0][1].chat_id,33,cmd);
  assert.ok(!sent[0][1].text.includes('Admin, balas'));
  if(cmd==='/redeem')assert.equal(sent[0][1].reply_markup.inline_keyboard[0][0].url,'https://simplecuanid.com/paket/gratis#kode-unik');
 }
});
test('admin authorization preserves public announcements and private moderation results',async()=>{
 const calls=[];
 let role='member';
 const api=async(method,body)=>{calls.push([method,body]);return {status:body.user_id===33?role:'member'}};
 await processUpdate(sql,message('/announce hello'),api);
 assert.equal(calls.at(-1)[1].chat_id,33);
 assert.match(calls.at(-1)[1].text,/khusus admin/);
 role='creator';
 await processUpdate(sql,message('/announce hello'),api);
 assert.equal(calls.at(-1)[1].chat_id,'-100999');
 await processUpdate(sql,message('/ban'),api);
 assert.ok(calls.some(([method])=>method==='banChatMember'));
 assert.equal(calls.at(-1)[1].chat_id,33);
 await processUpdate(sql,message('/help'),api);
 assert.match(calls.at(-1)[1].text,/Admin, balas/);
});
test('web promo links to dedicated instructions and claim form',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('components/orlena-promo.tsx'),/href="\/paket\/gratis"/);
 assert.match(read('components/sc-membership.tsx'),/<FreeAccessPromo\/>/);
 assert.match(read('app/paket/gratis/page.tsx'),/<FreeAccessPage/);
 assert.match(read('components/orlena-claim.tsx'),/Masukkan Kode SimpleCuan/);
 assert.match(read('app/admin/page.tsx'),/tab === "orlena"/);
});
