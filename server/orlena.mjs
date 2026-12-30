import {recapCommand,recapHelp} from './free-report.mjs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {broadcastCommand,fxRoom,isBroadcastCallback} from './telegram-fx.mjs';
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
export const claimURL='https://simplecuanid.com/paket/gratis#kode-unik';
export const room=()=>process.env.ORLENA_CHAT_ID?.trim()||'';
export const username=()=>process.env.ORLENA_USERNAME?.replace(/^@/,'').trim()||'OrlenaBot';
export const botURL=()=> 'https://t.me/'+username()+'?start=invite';
export const ready=()=>!!(process.env.ORLENA_TOKEN && /^-100\d+$/.test(room()) &&
 /^[a-zA-Z0-9_-]{32,256}$/.test(process.env.ORLENA_WEBHOOK_SECRET||'') &&
 (process.env.ORLENA_CODE_KEY||'').length>=32 && /^[a-zA-Z0-9_]{4,29}bot$/i.test(username()));
export const digest=s=>createHash('sha256').update(s).digest('hex');
export function validSecret(value){
 const expected=process.env.ORLENA_WEBHOOK_SECRET;
 return !!expected&&!!value&&timingSafeEqual(Buffer.from(digest(value)),Buffer.from(digest(expected)));
}
export function codeFor(id){
 const hex=createHmac('sha256',process.env.ORLENA_CODE_KEY).update('orlena:'+id).digest('hex').slice(0,24).toUpperCase();
 return 'SCID-'+hex.match(/.{6}/g).join('-');
}
export async function telegram(method,body={}){
 let request={headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
 if(method==='sendPhoto'&&body.photo==='https://simplecuanid.com/telegram/referral-promo.jpg'){
  const jpg=await readFile(path.join(process.cwd(),'public/telegram/referral-promo.jpg'));
  const form=new FormData();
  for(const [key,value] of Object.entries(body))if(key!=='photo')form.append(key,typeof value==='object'?JSON.stringify(value):String(value));
  form.append('photo',new Blob([jpg],{type:'image/jpeg'}),'referral.jpg');
  request={body:form};
 }
 const res=await fetch('https://api.telegram.org/bot'+process.env.ORLENA_TOKEN+'/'+method,{
  method:'POST',...request,cache:'no-store',signal:AbortSignal.timeout(method==='sendPhoto'?15000:7000)
 });
 const data=await res.json();
 if(!res.ok||!data.ok)throw Object.assign(Error('Telegram menolak permintaan'),{status:data.error_code||res.status,description:data.description});
 return data.result;
}
export const member=m=>['creator','administrator','member'].includes(m?.status)||(m?.status==='restricted'&&m.is_member===true);
const admin=m=>['creator','administrator'].includes(m?.status);
const button=(text,url)=>({text,url});
const nameOf=user=>[user.first_name,user.last_name].filter(Boolean).join(' ').slice(0,100)||'teman';
const render=(text,user,c)=>text.replaceAll('{target}',String(c.target)).replaceAll('{nama}',()=>nameOf(user));
const help='/invite — tautan undangan pribadi\n/status — undangan yang bisa ditukar\n/redeem — ambil kode lewat chat pribadi\n/rules — aturan grup\n/help — bantuan';
const modHelp='Admin, balas pesan anggota dengan /mute 30, /unmute, /kick, /ban, /unban, /pin atau /del. Gunakan /announce teks untuk pengumuman. Ketik /broadcast di chat pribadi untuk mengirim poster promo.';
export async function setup(){
 if(!ready())throw Error('env');
 const me=await telegram('getMe');
 if(me.username.toLowerCase()!==username().toLowerCase())throw Error('username');
 const chat=await telegram('getChat',{chat_id:room()});
 const rights=await telegram('getChatMember',{chat_id:room(),user_id:me.id});
 if(chat.type!=='supergroup'||!admin(rights)||!rights.can_invite_users)throw Error('rights');
 if(fxRoom()){
  const fx=await telegram('getChat',{chat_id:fxRoom()});
  const access=await telegram('getChatMember',{chat_id:fxRoom(),user_id:me.id});
  if(!['supergroup','channel'].includes(fx.type)||!admin(access)||(fx.type==='channel'&&access.status!=='creator'&&!access.can_post_messages))throw Error('fx rights');
 }
 await telegram('setMyName',{name:'SimpleCuan'});
 await telegram('setMyCommands',{commands:['start','invite','status','redeem','rules','help'].map((command,i)=>({command,description:['Mulai OrlenaBot','Tautan pribadi','Cek undangan','Tukar undangan','Aturan grup','Bantuan'][i]}))});
 await telegram('setWebhook',{url:'https://simplecuanid.com/api/orlena',secret_token:process.env.ORLENA_WEBHOOK_SECRET,allowed_updates:['message','chat_member','callback_query'],max_connections:1});
 return {group:chat.title,moderate:!!rights.can_restrict_members,remove:!!rights.can_delete_messages,pin:!!rights.can_pin_messages};
}

export async function processUpdate(sql,update,api=telegram){
 const g=room(), ev=update.update_id, change=update.chat_member,m=update.message;
 if(!Number.isSafeInteger(ev))return;
 if(isBroadcastCallback(update)){
  const q=update.callback_query;
  if(q.from?.is_bot||q.message?.chat?.type!=='private')return;
  const [c]=await sql`SELECT enabled FROM sc_bot_config`;
  if(!c?.enabled)return api('answerCallbackQuery',{callback_query_id:q.id,text:'Bot sedang nonaktif.'});
  return broadcastCommand(sql,update,api,g,async who=>admin(await api('getChatMember',{chat_id:g,user_id:who})));
 }
 // A verified admin can discover the new supergroup ID without disabling the webhook.
 if(m?.chat?.type==='supergroup'&&String(m.chat.id)!==g&&m.from&&!m.from.is_bot&&!m.sender_chat&&
   ['/fxid','/fxid@'+username().toLowerCase()].includes(m.text?.trim().toLowerCase())){
  if(!admin(await api('getChatMember',{chat_id:g,user_id:m.from.id})))return;
  if(!admin(await api('getChatMember',{chat_id:m.chat.id,user_id:m.from.id})))return;
  return api('sendMessage',{chat_id:m.from.id,text:'ID grup '+m.chat.title+': '+m.chat.id+'\nGunakan sebagai ORLENA_FX_CHAT_ID di Vercel.'});
 }
 const dm=m?.chat.type==='private';
 if(change?String(change.chat.id)!==g:!m||m.from?.is_bot||m.sender_chat||!m.from||(!dm&&String(m.chat.id)!==g)||!m.text?.startsWith('/'))return;
 const [c]=await sql`SELECT * FROM sc_bot_config`;
 if(!c)return;
 const send=(chat_id,text,buttons=[])=>api('sendMessage',{chat_id,text,link_preview_options:{is_disabled:true},...(buttons.length?{reply_markup:{inline_keyboard:buttons.map(b=>[b])}}:{})});
 const check=user_id=>api('getChatMember',{chat_id:g,user_id});
 if(change){
  const user=change.new_chat_member.user,joined=member(change.new_chat_member);
  if(user.is_bot||joined===member(change.old_chat_member))return;
  const link=c.enabled&&c.referrals&&joined?change.invite_link?.invite_link??null:null;
  const [saved]=await sql`SELECT sc_bot_join(${g},${user.id},${link},${joined},${change.date},${ev}) AS fresh`;
  if(saved.fresh&&joined&&c.enabled&&c.welcome_on)
   await send(g,render(c.welcome,user,c),[button(c.button,c.url),...(c.referrals?[button('Ajak teman',botURL())]:[])]);
  return;
 }
 if(!c.enabled)return;
 const who=m.from.id,chat=m.chat.id, [token,...args]=m.text.trim().split(/\s+/);
 const [cmd,mention]=token.toLowerCase().split('@');
 if(mention&&mention!==username().toLowerCase())return;
 if(cmd==='/rekap'){
  if(!admin(await check(who)))return;
  if(!dm)return send(chat,'Gunakan /rekap di chat pribadi bot.');
  return send(chat,await recapCommand(sql,api,args));
 }
 if(['/broadcast','/broaadcast'].includes(cmd)){
  if(!dm){if(!admin(await check(who)))return;return send(chat,'Untuk broadcast, admin buka chat pribadi bot lalu ketik /broadcast.',[button('Buka SimpleCuanBot',botURL())]);}
  return broadcastCommand(sql,update,api,g,async who=>admin(await check(who)));
 }
 const startButton=[button('Buka OrlenaBot',botURL())];
 const groupButtons=[button('Gabung SimpleCuan Chat','https://t.me/simplecuanchat')];
 // User-specific responses and moderation confirmations are private.
 // Telegram cannot deliver a first DM; disclose only a generic prompt in that case.
 const privateReply=async(text,buttons=[])=>{
  try{return await send(who,text,buttons);}
  catch(err){
   if(!dm&&[400,403].includes(err.status))return send(chat,'Buka chat pribadi OrlenaBot, tekan Start, lalu ulangi perintah.',startButton);
   throw err;
  }
 };
 if(cmd==='/start'||cmd==='/help'){
  const actor=await check(who).catch(()=>null);
  return privateReply((cmd==='/start'?render(c.intro,m.from,c)+'\n\n':'')+help+(admin(actor)?'\n\n'+recapHelp:'')+(admin(actor)&&c.moderation?'\n\n'+modHelp:''),[...groupButtons,button(c.button,c.url)]);
 }
 if(cmd==='/rules')return privateReply(c.rules);
 if(['/invite','/status','/redeem'].includes(cmd)){
  if(!c.referrals)return privateReply('Program undangan sedang dijeda.');
  if(!member(await check(who)))return privateReply('Gabung ke SimpleCuan Chat terlebih dahulu.',groupButtons);
  if(cmd==='/invite'){
   let [row]=await sql`SELECT link FROM sc_bot_links WHERE room=${g} AND owner_id=${who}`;
   if(!row){
    const created=await api('createChatInviteLink',{chat_id:g,name:'SC-'+randomUUID().slice(0,12)});
    [row]=await sql`INSERT INTO sc_bot_links(room,owner_id,link) VALUES(${g},${who},${created.invite_link}) ON CONFLICT(room,owner_id) DO UPDATE SET link=sc_bot_links.link RETURNING link`;
   }
   return privateReply('Bagikan tautan ini ke '+c.target+' teman baru. Setelah mereka bergabung, ketik /redeem.\n'+row.link,[button('Bagikan tautan','https://t.me/share/url?url='+encodeURIComponent(row.link))]);
  }
  if(cmd==='/redeem'){
   const seed=randomUUID();
   const [row]=await sql`SELECT sc_bot_issue(${g},${who},${ev},${seed},${digest(codeFor(seed))}) AS id`;
   if(row.id)return privateReply(render(c.reward,m.from,c)+'\n\n'+codeFor(row.id),[button('Klaim akses 7 hari',claimURL)]);
  }
  const [stat]=await sql`SELECT count(*) AS n, EXISTS(SELECT 1 FROM sc_bot_rewards WHERE room=${g} AND owner_id=${who} AND claimed_at IS NULL) AS pending FROM sc_bot_joins WHERE room=${g} AND owner_id=${who} AND present AND reward IS NULL`;
  return privateReply('Undangan aktif yang belum ditukar '+stat.n+'/'+c.target+'. '+(stat.pending?'Ketik /redeem untuk melihat kembali kode Anda.':Number(stat.n)>=c.target?'Ketik /redeem untuk mengambil kode.':'Gunakan /invite untuk membagikan tautan.'));
 }
 if(dm||!c.moderation||!['/mute','/unmute','/ban','/kick','/unban','/announce','/announcement','/pin','/del'].includes(cmd))return;
 const actor=await check(who);
 if(!admin(actor))return privateReply('Perintah khusus admin grup.');
 const can=right=>actor.status==='creator'||actor[right];
 if(cmd==='/announce'||cmd==='/announcement'){
  const text=m.text.slice(token.length).trim();
  return text&&text.length<=3500?send(g,'📢 '+text):privateReply('Gunakan /announce diikuti teks hingga 3.500 karakter.');
 }
 const target=m.reply_to_message;
 if(!target?.from||target.sender_chat||target.from.is_bot)return privateReply('Balas pesan anggota yang dituju.');
 if(cmd==='/pin'||cmd==='/del'){
  if(!can(cmd==='/pin'?'can_pin_messages':'can_delete_messages'))return privateReply('Izin admin tidak cukup.');
  await api(cmd==='/pin'?'pinChatMessage':'deleteMessage',{chat_id:g,message_id:target.message_id});
  return privateReply(cmd+' berhasil.');
 }
 const user_id=target.from.id;
 if(!can('can_restrict_members')||admin(await check(user_id)))return privateReply('Tindakan ini tidak diizinkan.');
 const body={chat_id:g,user_id};
 if(cmd==='/mute'||cmd==='/unmute'){
  const minutes=Number(args[0]??60);
  if(!Number.isInteger(minutes)||minutes<1||minutes>525600)return privateReply('Durasi mute 1–525600 menit.');
  const permissions=cmd==='/mute'?{can_send_messages:false}:(await api('getChat',{chat_id:g})).permissions;
  await api('restrictChatMember',{...body,permissions,until_date:cmd==='/mute'?Math.floor(Date.now()/1000)+60*minutes:0});
 }else if(cmd==='/ban')await api('banChatMember',body);
 else await api('unbanChatMember',{...body,only_if_banned:cmd==='/unban'});
 return privateReply(cmd+' berhasil untuk '+nameOf(target.from)+'.');
}
