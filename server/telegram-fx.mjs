import {createHash} from 'node:crypto';
export const fxRoom=()=>{
 const id=process.env.ORLENA_FX_CHAT_ID?.trim()||'';
 return /^-100\d+$/.test(id)&&id!==process.env.ORLENA_CHAT_ID?.trim()?id:'';
};
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const hash=value=>createHash('sha256').update(String(value)).digest('hex');
const wib=value=>{const d=new Date(value);return Number.isFinite(+d)?d.toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'})+' WIB':'—';};
const site='https://simplecuanid.com';
const keyboard={inline_keyboard:[[ {text:'Buka SimpleCuan',url:site} ],[{text:'Komunitas SimpleCuan Chat',url:'https://t.me/simplecuanchat'}]]};
const footer='\n\n⚠️ Sinyal dan prediksi bukan jaminan hasil. Kelola risiko.';
export const promoCaption=`🎁 <b>INVITE 5 TEMAN, GRATIS AKSES PREMIUM 1 MINGGU!</b>

Mau menikmati akses penuh SimpleCuan tanpa biaya? Sekarang kamu bisa mendapatkannya secara <b>GRATIS!</b>

✨ <b>Apa yang kamu dapatkan?</b>
• Akses puluhan signal premium setiap hari.
• Prediksi dan analisis news market.
• Akses penuh SimpleCuan selama 7 hari.

📌 <b>Cara mendapatkan akses:</b>

1️⃣ Ketik /invite di grup SimpleCuan.
2️⃣ Bagikan link undangan pribadimu.
3️⃣ Ajak 5 teman bergabung melalui link tersebut.
4️⃣ Ketik /redeem untuk mendapatkan kode unik.
5️⃣ Klaim kode di <a href="https://simplecuanid.com">https://simplecuanid.com</a>

💚 Tanpa biaya! Cukup undang 5 teman dan klaim hadiahmu.

🚀 <b>Ayo Join SimpleCuan Indonesia Sekarang!</b>

🌐 Website: <a href="https://simplecuanid.com">https://simplecuanid.com</a>
👥 Komunitas: <a href="https://t.me/simplecuanchat">https://t.me/simplecuanchat</a>`;
export const promoPhoto=site+'/telegram/referral-promo.jpg';

// One durable claim per destination/key. Retry only explicit 429, not ambiguous
// transport failures: Telegram has no idempotency key for sendPhoto/sendMessage.
export async function deliver(sql,api,destination,key,method,body){
 const [claim]=await sql`INSERT INTO sc_telegram_delivery(destination,delivery_key)
 VALUES(${destination},${key}) ON CONFLICT(destination,delivery_key) DO UPDATE
 SET state='sending',attempts=sc_telegram_delivery.attempts+1,touched_at=now()
 WHERE sc_telegram_delivery.state='rejected' AND sc_telegram_delivery.attempts<4
 AND sc_telegram_delivery.touched_at<now()-interval '30 seconds' RETURNING state`;
 if(!claim)return 'skipped';
 let result;
 try{result=await api(method,{...body,chat_id:destination});}
 catch(e){
  const state=Number(e?.status)===429?'rejected':'unknown';
  await sql`UPDATE sc_telegram_delivery SET state=${state},touched_at=now() WHERE destination=${destination} AND delivery_key=${key}`;
  return state;
 }
 await sql`UPDATE sc_telegram_delivery SET state='sent',message_id=${result?.message_id??null},touched_at=now() WHERE destination=${destination} AND delivery_key=${key}`;
 return 'sent';
}

export function signalCandidates(feed,now=Math.floor(Date.now()/1000)){
 return (Array.isArray(feed?.rows)?feed.rows:[]).filter(s=>s&&s.id&&s.mode==='live'&&
  ['pending','active'].includes(s.status)&&['buy','sell','long','short'].includes(String(s.side).toLowerCase())&&
  Number.isFinite(s.sharedAt)&&s.sharedAt<=now&&now-s.sharedAt<=600&&
  (s.status!=='pending'||Number(s.expiresAt)>now)&&[s.entry,s.tp,s.sl].every(Number.isFinite)).slice(0,3);
}
export function signalMessage(s){
 return '📊 <b>SINYAL GRATIS • SimpleCuan FX</b>\n\n'+
  '<b>'+esc(s.market)+'</b> • '+esc(s.timeframe)+' • '+esc(String(s.side).toUpperCase())+
  '\nStatus: '+(s.status==='active'?'Aktif':'Menunggu entry')+
  '\nEntry: '+esc(s.entry)+'\nTake Profit: '+esc(s.tp)+'\nStop Loss: '+esc(s.sl)+
  '\nRilis gratis: '+esc(wib(s.sharedAt*1000))+footer;
}
export function predictionMessage(p){
 const bias={usd_up:'USD menguat',usd_down:'USD melemah',mixed:'Campuran / netral'}[p.bias]||'—';
 const analysis=String(p.analysis??'');
 const excerpt=analysis.length>2800?analysis.slice(0,2800)+'… (selengkapnya di website)':analysis;
 return '📰 <b>PREDIKSI NEWS GRATIS • SimpleCuan FX</b>\n\n<b>'+esc(p.title)+'</b>'+
  '\nJadwal news: '+esc(wib(p.release_at))+'\nArah: '+bias+
  '\n\n'+esc(excerpt)+footer;
}
export async function publishFx(sql,feed,api,now=Math.floor(Date.now()/1000)){
 const destination=fxRoom();
 if(!destination||!process.env.ORLENA_TOKEN)return {enabled:false};
 const [config]=await sql`SELECT enabled FROM sc_bot_config WHERE singleton`;
 if(!config?.enabled)return {enabled:false};
 // Source must be the persisted public_feed, never members/checkpoint.
 const results=[];
 for(const s of signalCandidates(feed,now)){
  results.push(await deliver(sql,api,destination,'signal:'+hash(s.id),'sendMessage',{
   text:signalMessage(s),parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:keyboard
  }));
 }
 // Same visibility rule as non-member page: only latest public card.
 const [p]=await sql`WITH latest AS (
  SELECT id,title,analysis,bias,release_at,reveal_at FROM sc_predictions
  WHERE audience='public' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1
 ) SELECT * FROM latest WHERE (reveal_at IS NULL OR reveal_at<=now())
 AND coalesce(reveal_at,release_at)>=now()-interval '24 hours'`;
 if(p?.id)results.push(await deliver(sql,api,destination,'prediction:'+hash(p.id),'sendMessage',{
  text:predictionMessage(p),parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:keyboard
 }));
 return {enabled:true,sent:results.filter(s=>s==='sent').length,failed:results.filter(s=>s==='unknown'||s==='rejected').length};
}

export function isBroadcastCallback(update){return typeof update?.callback_query?.data==='string'&&/^scpromo:(chat|fx|both|cancel)$/.test(update.callback_query.data);}
export async function broadcastCommand(sql,update,api,chatRoom,checkAdmin){
 const q=update.callback_query,m=update.message,who=q?.from?.id??m?.from?.id;
 if(!who)return;
 const chat=q?.message?.chat??m?.chat;
 if(chat?.type!=='private'||String(chat.id)!==String(who))return;
 const answer=text=>api('answerCallbackQuery',{callback_query_id:q.id,text,show_alert:true});
 if(!await checkAdmin(who))return q?answer('Perintah khusus admin SimpleCuan Chat.'):api('sendMessage',{chat_id:who,text:'Perintah khusus admin SimpleCuan Chat.'});
 if(!q){
  const rows=[[{text:'SimpleCuan Chat',callback_data:'scpromo:chat'}]];
  if(fxRoom())rows.push([{text:'SimpleCuan FX',callback_data:'scpromo:fx'}],[{text:'Kedua grup',callback_data:'scpromo:both'}]);
  rows.push([{text:'Batal',callback_data:'scpromo:cancel'}]);
  return api('sendMessage',{chat_id:who,text:'Pilih tujuan broadcast poster Invite 5 Teman.'+(!fxRoom()?'\nFX belum dikonfigurasi.':''),reply_markup:{inline_keyboard:rows}});
 }
 const target=q.data.split(':')[1];
 if(!Number.isSafeInteger(q.message?.message_id)||!Number.isFinite(q.message?.date)||Math.floor(Date.now()/1000)-q.message.date>3600)return answer('Menu kedaluwarsa. Ketik /broadcast lagi.');
 if(target==='cancel'){
  await answer('Dibatalkan.');
  await api('editMessageReplyMarkup',{chat_id:who,message_id:q.message.message_id,reply_markup:{inline_keyboard:[]}}).catch(()=>{});
  return;
 }
 const destinations=target==='chat'?[[chatRoom,'SimpleCuan Chat']]:target==='fx'?[[fxRoom(),'SimpleCuan FX']]:[[chatRoom,'SimpleCuan Chat'],[fxRoom(),'SimpleCuan FX']];
 if(destinations.some(([id])=>!id))return answer('ID SimpleCuan FX belum dikonfigurasi.');
 await api('answerCallbackQuery',{callback_query_id:q.id,text:'Mengirim broadcast…'});
 const notes=[];
 for(const [id,label] of destinations){
  const state=await deliver(sql,api,id,'promo:'+who+':'+q.message.message_id,'sendPhoto',{
   photo:promoPhoto,caption:promoCaption,parse_mode:'HTML',reply_markup:keyboard
  });
  notes.push(label+': '+({sent:'terkirim ✅',skipped:'sudah diproses / cek riwayat grup',rejected:'ditolak Telegram (coba setelah 30 detik)',unknown:'gagal atau tidak pasti — cek grup sebelum mengulang'}[state]));
 }
 return api('sendMessage',{chat_id:who,text:notes.join('\n')});
}
