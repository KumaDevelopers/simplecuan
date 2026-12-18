// Integration in an isolated PGlite database. No live Telegram or Neon requests.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {processUpdate,digest,room} from '../server/orlena.mjs';
const {PGlite}=await import(process.env.PGLITE_PATH||'@electric-sql/pglite');
const db=new PGlite();
process.env.ORLENA_CODE_KEY='test-only'.repeat(6);
process.env.ORLENA_CHAT_ID='-100123456789';
process.env.ORLENA_USERNAME='OrlenaBot';
const sql=async(parts,...params)=>(await db.query(parts.reduce((a,b,i)=>a+'$'+i+b),params)).rows;
try{
 for(const file of ['schema','orlena','orlena'])await db.exec(readFileSync('db/'+file+'.sql','utf8'));
 await db.exec('UPDATE sc_bot_config SET enabled=true');
 const messages=[],link='https://t.me/+test',chat={id:Number(room()),type:'supergroup'};
 const api=async(method,body)=>{
  if(method==='getChatMember')return {status:'member'};
  if(method==='createChatInviteLink')return {invite_link:link};
  if(method==='sendMessage'){messages.push(body);return true}
  throw Error(method);
 };
 let id=0;
 const cmd=(text,who=101)=>processUpdate(sql,{update_id:++id,message:{from:{id:who,first_name:'Ana'},chat,text}},api);
 const join=(person,present=true,source=link)=>processUpdate(sql,{update_id:++id,chat_member:{
  chat,date:1700000000+id,invite_link:{invite_link:source},old_chat_member:{status:present?'left':'member'},
  new_chat_member:{status:present?'member':'left',user:{id:person,first_name:'Budi'}}}},api);
 await cmd('/invite');
 assert.equal(messages.at(-1).chat_id,101);
 await join(101);await join(204,true,'other');await join(204,false);await join(204);
 for(let i=1;i<=5;i++)await join(i);
 await join(5,false);await join(4);
 await cmd('/status');assert.match(messages.at(-1).text,/4\/5/);
 await cmd('/redeem');assert.match(messages.at(-1).text,/4\/5/);
 await join(5);await cmd('/redeem');
 const code=messages.at(-1).text.split('\n').at(-1);
 assert.match(code,/^SCID-([A-F0-9]{6}-){3}[A-F0-9]{6}$/);
 await cmd('/redeem');assert.ok(messages.at(-1).text.endsWith(code));
 assert.equal(messages.some(m=>m.chat_id!==101&&m.text.includes('SCID-')),false);
 const claim=async(code,user,hash=null)=>(await sql`SELECT sc_bot_claim(${digest(code)},${user},${hash}) AS result`)[0].result;
 const results=await Promise.all([claim(code,'ana','newhash'),claim(code,'other','hash')]);
 assert.equal(results.filter(x=>x==='invalid').length,1);
 const [first]=await sql`SELECT username,membership_expires_at AS expiry FROM sc_members`;
 assert.ok(Math.abs(+new Date(first.expiry)-Date.now()-604800000)<30000);
 for(let i=6;i<=10;i++)await join(i);
 await cmd('/redeem');
 const next=messages.at(-1).text.split('\n').at(-1);
 assert.notEqual(code,next);
 await db.exec("INSERT INTO sc_members(username,password_hash,slot) SELECT 'user'||i,'pass',i FROM generate_series(2,10) i");
 assert.equal(await claim(next,'newaccount','pw'),'full');
 assert.equal(await claim(next,'user2'),'permanent');
 assert.equal(await claim(next,first.username,'pw'),'exists');
 const extended=await claim(next,first.username);
 assert.equal(+new Date(extended)-new Date(first.expiry),604800000);
 assert.equal(await claim(next,first.username),'invalid');
 await db.exec("UPDATE sc_members SET membership_expires_at=now()-interval '1 month' WHERE username='user2'");
 for(let i=11;i<=15;i++)await join(i);
 await cmd('/redeem');
 const last=messages.at(-1).text.split('\n').at(-1);
 assert.ok(Math.abs(+new Date(await claim(last,'user2'))-Date.now()-604800000)<30000);
 await cmd('/ban');assert.match(messages.at(-1).text,/khusus admin/);
 console.log('PASS migration, joins, private delivery, replay, single-use, slots, signup, extension, reactivation, admin gate');
}finally{await db.close()}
