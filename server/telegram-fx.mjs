import {publicActive,activationTime,publicResult,resultName} from '../lib/market-policy.mjs';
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

// One durable claim per destination/key. Retry explicit Telegram rejections, not ambiguous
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
  const status=Number(e?.status);
  const state=(status===429||method==='sendMessage'&&[400,403].includes(status))?'rejected':'unknown';
  await sql`UPDATE sc_telegram_delivery SET state=${state},touched_at=now() WHERE destination=${destination} AND delivery_key=${key}`;
  if(method==='sendPhoto'&&[400,403].includes(e?.status))return 'Telegram '+e.status+' — '+String(e.description||'periksa ID dan izin posting').slice(0,160);
  return state;
 }
 await sql`UPDATE sc_telegram_delivery SET state='sent',message_id=${result?.message_id??null},touched_at=now() WHERE destination=${destination} AND delivery_key=${key}`;
 return 'sent';
}

export function signalCandidates(feed,now=Math.floor(Date.now()/1000)){
 return (Array.isArray(feed?.rows)?feed.rows:[]).filter(s=>s&&s.id&&
  publicActive(s)&&activationTime(s)<=now&&['buy','sell','long','short'].includes(String(s.side).toLowerCase())&&
  Number.isFinite(s.sharedAt)&&s.sharedAt<=now&&
  [s.entry,s.tp,s.sl].every(Number.isFinite)).slice(0,3);
}
export function signalMessage(s){
 return '📊 <b>SINYAL GRATIS • SimpleCuan FX</b>\n\n'+
  '<b>'+esc(s.market)+'</b> • '+esc(s.timeframe)+' • '+esc(String(s.side).toUpperCase())+(s.orderType==='stop'?' STOP':s.orderType==='limit'?' LIMIT':'')+
  '\nStatus: Aktif • '+(s.mode==='technical-replay'?'SIM (simulasi OHLC)':'LIVE')+
  '\nEntry: '+esc(s.entry)+'\nTake Profit: '+esc(s.tp)+'\nStop Loss: '+esc(s.sl)+
  '\nRilis gratis: '+esc(wib(Math.max(s.sharedAt,activationTime(s))*1000))+footer;
}
export function predictionMessage(p){
 const currency=p.title?.match(/^\[([A-Z]{3})\]/)?.[1]||'USD';
 const up=p.bias==='usd_up';
 const line=(good,asset)=>(good?'🟢 Good':'🔴 Bad')+' for '+asset;
 const direction=p.bias==='mixed'?'Arah : Mix Data':
  (up||p.bias==='usd_down')?line(up,currency)+(currency==='USD'?'\n'+line(!up,'Gold'):''):'Arah : —';
 const analysis=String(p.analysis??'').trim();
 const excerpt=analysis.length>2800?analysis.slice(0,2800)+'… (selengkapnya di website)':analysis;
 return '📰 <b>Prediksi News</b> · SimpleCuan FX\n\n<b>'+esc(p.title)+'</b>'+
  '\n🕒 '+esc(wib(p.release_at))+'\n\n<b>'+direction+'</b>'+
  (excerpt?'\n\n<b>Analisis</b>\n'+esc(excerpt):'')+footer;
}

// One-off format migration. Only the confirmed public FOMC post can be edited.
export async function refreshFomcFormat(sql,api){
 const room=fxRoom();
 if(!room||!process.env.ORLENA_TOKEN)return 'disabled';
 const key='format-v2:prediction:7';
 const [p]=await sql`SELECT p.title,p.analysis,p.bias,p.release_at,d.message_id
 FROM sc_predictions p JOIN sc_telegram_delivery d ON d.destination=${room}
 AND d.delivery_key=${'prediction:'+hash('7')} AND d.state='sent' AND d.message_id>0
 WHERE p.id=7 AND p.title='[USD] FOMC Minutes' AND p.audience='public'
 AND p.deleted_at IS NULL AND p.reveal_at<=now()
 AND EXISTS(SELECT 1 FROM sc_bot_config WHERE singleton AND enabled)`;
 if(!p)return 'unavailable';
 const [claim]=await sql`INSERT INTO sc_telegram_delivery(destination,delivery_key)
 VALUES(${room},${key}) ON CONFLICT(destination,delivery_key) DO UPDATE SET touched_at=now()
 WHERE sc_telegram_delivery.state='sending' AND sc_telegram_delivery.touched_at<now()-interval '60 seconds'
 RETURNING state`;
 if(!claim){
  const [row]=await sql`SELECT state FROM sc_telegram_delivery WHERE destination=${room} AND delivery_key=${key}`;
  return row?.state==='sent'?'done':'pending';
 }
 try{
  await api('editMessageText',{chat_id:room,message_id:Number(p.message_id),text:predictionMessage(p),
   parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:keyboard});
 }catch(e){
  if(!/message is not modified/i.test(e?.description||''))return 'failed';
 }
 await sql`UPDATE sc_telegram_delivery SET state='sent',message_id=${p.message_id},touched_at=now()
 WHERE destination=${room} AND delivery_key=${key}`;
 return 'edited';
}
export function resultMessage(s){
 const pipText=(s.pips>0?'+':'')+s.pips;
 const tf=String(s.timeframe).replace(/^(\d+)([mhdw])$/i,(_,n,u)=>u.toUpperCase()+n);
 return '<b>'+esc(resultName(s).toUpperCase())+' • '+pipText+' pips</b>\n'+
  esc(s.market)+' • '+esc(String(s.side).toUpperCase())+' • '+esc(tf)+' • '+(s.mode==='technical-replay'?'SIM':'LIVE')+
  (Number.isFinite(s.exit)?'\nExit: '+esc(s.exit):'')+'\nSelesai: '+esc(wib(s.resolvedAt*1000));
}
async function replyToResults(sql,feed,api,destination,now){
 // Matching a sent post in this exact destination also prevents member-only results leaking.
 const candidates=new Map();
 for(const s of feed?.fxOutcomes??feed?.rows??[]){
  if(!s?.id||!publicResult(s)||s.resolvedAt>now||now-s.resolvedAt>=86400)continue;
  candidates.set('signal:'+hash(s.id),s);
 }
 if(!candidates.size)return [];
 const originals=await sql`SELECT original.delivery_key,original.message_id FROM sc_telegram_delivery original
  WHERE original.destination=${destination} AND original.state='sent' AND original.message_id>0
   AND original.delivery_key IN (SELECT jsonb_array_elements_text(${JSON.stringify([...candidates.keys()])}::jsonb))
   AND NOT EXISTS (SELECT 1 FROM sc_telegram_delivery reply WHERE reply.destination=original.destination
    AND reply.delivery_key='result:'||original.delivery_key AND (reply.state<>'rejected' OR reply.attempts>=4 OR reply.touched_at>=now()-interval '30 seconds'))
  ORDER BY original.touched_at LIMIT 3`;
 const replies=[];
 for(const original of originals){
  const s=candidates.get(original.delivery_key),message_id=Number(original.message_id);
  if(!s||!Number.isSafeInteger(message_id)||message_id<=0)continue;
  replies.push(await deliver(sql,api,destination,'result:'+original.delivery_key,'sendMessage',{
   text:resultMessage(s),parse_mode:'HTML',reply_parameters:{message_id,allow_sending_without_reply:false}
  }));
 }
 return replies;
}
// Persist pending work separately from the original Telegram message ID.
// A revision guards against clearing a newer correction during an API request.
export async function queueNews(sql,id,editOnly){
 const room=fxRoom();
 if(!room||!id)return;
 await sql`INSERT INTO sc_telegram_delivery(destination,delivery_key,state)
 VALUES(${room},${'news-sync:'+id},${editOnly?'rejected':'sending'})
 ON CONFLICT(destination,delivery_key) DO UPDATE SET
 state=CASE WHEN sc_telegram_delivery.state='sending' THEN 'sending' ELSE excluded.state END,
 attempts=sc_telegram_delivery.attempts+1,touched_at=now()`;
}
export async function syncNews(sql,api){
 const room=fxRoom();
 if(!room||!process.env.ORLENA_TOKEN)return [];
 const [config]=await sql`SELECT enabled FROM sc_bot_config WHERE singleton`;
 return config?.enabled?publishNews(sql,api,room):[];
}
async function publishNews(sql,api,room){
 const due=await sql`WITH latest AS (
   SELECT id FROM sc_predictions WHERE audience='public' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1
 )
 SELECT p.id,p.title,p.analysis,p.bias,p.release_at,q.attempts AS revision,q.state AS job,
 d.message_id,d.state AS delivery FROM sc_predictions p
 LEFT JOIN sc_telegram_delivery q ON q.destination=${room} AND q.delivery_key='news-sync:'||p.id::text
 LEFT JOIN sc_telegram_delivery d ON d.destination=${room} AND d.delivery_key='prediction:'||encode(sha256(convert_to(p.id::text,'UTF8')),'hex')
 WHERE p.audience='public' AND p.deleted_at IS NULL AND (p.reveal_at IS NULL OR p.reveal_at<=now())
 AND (q.state IN ('sending','rejected') OR (q.state IS NULL AND p.id IN (SELECT id FROM latest)
 AND coalesce(p.reveal_at,p.release_at)>=now()-interval '24 hours' AND (d.state IS NULL OR d.state='rejected')))
 ORDER BY q.touched_at NULLS FIRST LIMIT 20`;
 const results=[];
 for(const p of due){
  const body={text:predictionMessage(p),parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:keyboard};
  let status;
  if(p.delivery==='sent'){
   const mid=Number(p.message_id);
   if(!Number.isSafeInteger(mid)||mid<=0){status='unknown'}
   else try{
    await api('editMessageText',{...body,chat_id:room,message_id:mid});
   }catch(e){
    if(!/message is not modified/i.test(e?.description||'')){status='rejected'}
   }
   status??='edited';
  }else if(p.job==='rejected'){
   // An edit without a known original must never create a post.
   status='unknown';
  }else{
   status=await deliver(sql,api,room,'prediction:'+hash(p.id),'sendMessage',body);
  }
  if(status==='unknown'||status==='rejected'||status==='skipped'){
   await sql`UPDATE sc_telegram_delivery SET touched_at=now() WHERE destination=${room} AND delivery_key=${'news-sync:'+p.id} AND attempts=${p.revision??0}`;
  }
  results.push(status);
  if(p.revision && (status==='sent'||status==='edited')){
   await sql`UPDATE sc_telegram_delivery SET state='sent',touched_at=now()
    WHERE destination=${room} AND delivery_key=${'news-sync:'+p.id} AND attempts=${p.revision}`;
  }
 }
 return results;
}

export async function publishFx(sql,feed,api,now=Math.floor(Date.now()/1000)){
 const destination=fxRoom();
 if(!destination||!process.env.ORLENA_TOKEN)return {enabled:false,reason:'fx_configuration'};
 const [config]=await sql`SELECT enabled FROM sc_bot_config WHERE singleton`;
 if(!config?.enabled)return {enabled:false,reason:'bot_inactive'};
 if(!feed||Number.isFinite(feed.at)&&(feed.at>now+30||now-feed.at>150)){
  await publishNews(sql,api,destination);
  return {enabled:true,sent:0,failed:1,reason:'stale_feed'};
 }
 // Source must be the persisted public_feed, never members/checkpoint.
 const results=[];
 for(const s of signalCandidates(feed,now)){
  results.push(await deliver(sql,api,destination,'signal:'+hash(s.id),'sendMessage',{
   text:signalMessage(s),parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:keyboard
  }));
 }
 results.push(...await replyToResults(sql,feed,api,destination,now));
 results.push(...await publishNews(sql,api,destination));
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
 const direct=!q&&/^\/broa{1,2}dcast(?:@\w+)?\s+(chat|fx|both)$/i.exec(m.text.trim())?.[1]?.toLowerCase();
 if(!q&&!direct){
  let hint='';
  try{
   const info=await api('getWebhookInfo',{});
   if(info.url===site+'/api/orlena'&&Array.isArray(info.allowed_updates)&&info.allowed_updates.length&&!info.allowed_updates.includes('callback_query')){
    await api('setWebhook',{url:info.url,secret_token:process.env.ORLENA_WEBHOOK_SECRET,
      allowed_updates:[...new Set([...info.allowed_updates,'message','chat_member','callback_query'])],max_connections:1,drop_pending_updates:false});
   }
  }catch{hint='\nWebhook belum dapat diperiksa.';}
  const rows=[[{text:'SimpleCuan Chat',callback_data:'scpromo:chat'}]];
  if(fxRoom())rows.push([{text:'SimpleCuan FX',callback_data:'scpromo:fx'}],[{text:'Kedua grup',callback_data:'scpromo:both'}]);
  rows.push([{text:'Batal',callback_data:'scpromo:cancel'}]);
  return api('sendMessage',{chat_id:who,text:'Pilih tujuan broadcast poster Invite 5 Teman.'+(!fxRoom()?'\nFX belum dikonfigurasi.':'\nJika tombol tidak merespons, ketik /broadcast both untuk mengirim ke kedua tujuan.')+hint,reply_markup:{inline_keyboard:rows}});
 }
 const target=direct||q.data.split(':')[1];
 const mid=q?.message?.message_id??m?.message_id;
 if(q&&(!Number.isSafeInteger(q.message?.message_id)||!Number.isFinite(q.message?.date)||Math.floor(Date.now()/1000)-q.message.date>3600))return answer('Menu kedaluwarsa. Ketik /broadcast lagi.');
 if(target==='cancel'){
  await answer('Dibatalkan.');
  await api('editMessageReplyMarkup',{chat_id:who,message_id:q.message.message_id,reply_markup:{inline_keyboard:[]}}).catch(()=>{});
  return;
 }
 const destinations=target==='chat'?[[chatRoom,'SimpleCuan Chat']]:target==='fx'?[[fxRoom(),'SimpleCuan FX']]:[[chatRoom,'SimpleCuan Chat'],[fxRoom(),'SimpleCuan FX']];
 if(destinations.some(([id])=>!id))return q?answer('ID FX belum diatur.'):api('sendMessage',{chat_id:who,text:'ID FX belum diatur.'});
 if(!Number.isSafeInteger(mid))return;
 if(q)await api('answerCallbackQuery',{callback_query_id:q.id,text:'Mengirim broadcast…'}).catch(()=>{});
 const notes=await Promise.all(destinations.map(async ([id,label])=>{
  try{
   const state=await deliver(sql,api,id,'promo:'+who+':'+mid,'sendPhoto',{
    photo:promoPhoto,caption:promoCaption,parse_mode:'HTML',reply_markup:keyboard
   });
   const status={sent:'terkirim ✅',skipped:'sudah diproses, cek riwayat',rejected:'Telegram 429, tunggu sebelum mencoba lagi',unknown:'hasil tidak pasti, cek grup sebelum mengulang'};
   return label+': '+(status[state]??state);
  }catch(e){
   return label+': '+(e.code==='42P01'?'tabel belum ada, jalankan db/telegram-fx.sql di Neon.':'status database tidak pasti, cek riwayat sebelum mengulang.');
  }
 }));
 return api('sendMessage',{chat_id:who,text:notes.join('\n')});
}
