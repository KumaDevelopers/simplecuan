// Local helper for a NEW bot only. Reads recent chat IDs without changing Telegram settings.
import {randomBytes} from 'node:crypto';
if(!process.env.ORLENA_TOKEN){
 console.log('Salin kedua rahasia ini ke Vercel sekali saja. Jangan publikasikan atau ubah kunci setelah kode diterbitkan.');
 for(const key of ['ORLENA_CODE_KEY','ORLENA_WEBHOOK_SECRET'])console.log(key+'='+randomBytes(32).toString('hex'));
}else{
 try{
  const {telegram}=await import('../server/orlena.mjs');
  const me=await telegram('getMe');
  console.log('ORLENA_USERNAME='+me.username);
  if((await telegram('getWebhookInfo')).url)throw Error();
  const updates=await telegram('getUpdates',{timeout:0});
  const groups=new Map();
  for(const u of updates){
   const c=(u.message??u.my_chat_member)?.chat;
   if(c?.type==='supergroup')groups.set(c.id,c.title);
  }
  for(const [id,title] of groups)console.log(title+'  ORLENA_CHAT_ID='+id);
  if(!groups.size)console.log('Kirim /start@'+me.username+' di supergroup, lalu jalankan lagi.');
 }catch{console.error('Periksa token dan koneksi. Pencarian ID hanya untuk bot baru tanpa webhook aktif.');process.exitCode=1}
}
