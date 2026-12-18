import type {NextRequest} from 'next/server';
import {adminAccess,clean,privateJson,readInput,fail} from '../../../../server/editorial';
import {ready,room,username,setup,telegram} from '../../../../server/orlena.mjs';
export async function GET(req:NextRequest){
 try{
  const a=await adminAccess(req,false);
  if(a instanceof Response)return a;
  const [config]=await a.sql`SELECT * FROM sc_bot_config`;
  const g=ready()?room():'0';
  const [stats]=await a.sql`SELECT
   (SELECT count(*) FROM sc_bot_links WHERE room=${g}) links,
   (SELECT count(*) FROM sc_bot_joins WHERE room=${g} AND owner_id IS NOT NULL AND present) invited,
   count(*) issued,count(claimed_at) claimed FROM sc_bot_rewards WHERE room=${g}`;
  const history=await a.sql`SELECT owner_id::text,issued_at,claimed_at,claimed_by,cost FROM sc_bot_rewards WHERE room=${g} ORDER BY issued_at DESC LIMIT 15`;
  return privateJson({config,stats,history,ready:ready(),username:username()});
 }catch{return fail('Periksa DATABASE_URL dan jalankan db/orlena.sql di Neon.');}
}
export async function POST(req:NextRequest){
 try{
  const a=await adminAccess(req);
  if(a instanceof Response)return a;
  const d=await readInput(req,24000);
  if(!d)return fail('Data tidak valid.',400);
  if(d.action==='connect'){
   if(!ready())return fail('Lengkapi variabel ORLENA di Vercel.',400);
   const info=await setup();
   return privateJson({message:'Webhook aktif di '+info.group+'. '+(!info.moderate||!info.remove||!info.pin?'Periksa izin batasi anggota, hapus, dan sematkan pesan.':'Izin moderasi lengkap.')});
  }
  if(d.action==='announce'){
   const body=clean(d.text,3500);
   const [c]=await a.sql`SELECT enabled FROM sc_bot_config`;
   if(!ready()||!c.enabled||!body)return fail('Aktifkan bot dan isi teks pengumuman.',400);
   await telegram('sendMessage',{chat_id:room(),text:'📢 '+body});
   return privateJson({message:'Pengumuman terkirim.'});
  }
  if(d.action!=='save')return fail('Aksi tidak dikenal.',400);
  const groupURL=clean(d.group_url,300);
  if(groupURL&&!/^https:\/\/t\.me\/[+a-zA-Z0-9_-]+$/.test(groupURL))return fail('Gunakan tautan grup https://t.me/…',400);
  const target=Number(d.target),welcome=clean(d.welcome,900),intro=clean(d.intro,900),reward=clean(d.reward,900),button=clean(d.button,60),url=clean(d.url,400),rules=clean(d.rules,1800);
  if(!Number.isInteger(target)||target<1||target>100||!welcome||!intro||!reward||!rules||!button||!URL.canParse(url)||new URL(url).protocol!=='https:'||
    [welcome,intro,reward].some(s=>(s.match(/\{nama\}/g)||[]).length>5))return fail('Lengkapi semua pesan, target 1–100 dan URL HTTPS yang valid.',400);
  if(d.enabled===true&&!ready())return fail('Lengkapi konfigurasi bot di Vercel.',400);
  await a.sql`UPDATE sc_bot_config SET group_url=${groupURL},enabled=${d.enabled===true},welcome_on=${d.welcome_on===true},referrals=${d.referrals===true},moderation=${d.moderation===true},target=${target},welcome=${welcome},intro=${intro},reward=${reward},button=${button},url=${url},rules=${rules} WHERE singleton`;
  return privateJson({message:'Pengaturan tersimpan.'});
 }catch{return fail('Periksa database, token BotFather, username, ID supergroup dan izin admin bot.');}
}
