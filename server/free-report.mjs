import {day} from '../lib/market-policy.mjs';
import {monday,dateShift,report,monthReport} from '../lib/free-report.mjs';
import {deliver,fxRoom} from './telegram-fx.mjs';
export async function published(sql,start,end){
 const from=Date.parse(start+'T00:00:00+07:00')/1000,until=Date.parse(end+'T00:00:00+07:00')/1000+86400;
 const [state]=await sql`SELECT to_regclass('sc_free_outcomes') AS ledger,public_feed->'fxOutcomes' AS recent,checkpoint->'freePending' AS pending FROM sc_market_board WHERE id=1`;
 if(!state)throw Error('Board unavailable');
 const saved=state.ledger?await sql`SELECT result FROM sc_free_outcomes WHERE (result->>'resolvedAt')::numeric>=${from} AND (result->>'resolvedAt')::numeric<${until}`:[];
 return [...saved.map(x=>x.result),...(state.pending??[]),...(state.recent??[])];
}
export async function monthly(sql,month,now){
 const {start,end}=monthReport([],month,now);
 return monthReport(await published(sql,start,end),month,now);
}
const signed=n=>(n>0?'+':'')+n.toLocaleString('id-ID',{maximumFractionDigits:1})+' pip';
const fmt=date=>date.split('-').reverse().join('/');
export function weeklyText(r,now){
 return ['SimpleCuan FX • Sinyal gratis',fmt(r.start)+' – '+fmt(r.end),'',...r.days.map((d,i)=>['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'][i]+' '+fmt(d.date)+' · '+(d.date>day(now)?'Belum berlangsung':d.n?signed(d.net)+' ('+d.n+' selesai)':'0 pip (0 selesai)')),'','Total neto '+signed(r.net)+' · '+r.n+' selesai','Hasil hingga '+new Date(now*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'short',timeStyle:'short'})+' WIB'].join('\n');
}
async function settings(sql){
 await sql`CREATE TABLE IF NOT EXISTS sc_free_recap(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT true,minute integer NOT NULL DEFAULT 1380)`;
 const [cfg]=await sql`SELECT enabled,minute FROM sc_free_recap WHERE singleton`;
 return cfg??{enabled:true,minute:1380};
}
export function dueWeek(now,minute){
 const date=day(now),start=monday(date),mins=Math.floor((now+25200)/60)%1440;
 if(date===dateShift(start,6)&&mins>=minute)return start;
 if(date===start&&mins<180)return dateShift(start,-7);
 return null;
}
async function message(sql,start,now){
 const end=dateShift(start,6);
 return weeklyText(report(await published(sql,start,end),start,end,now),now);
}
export async function autoRecap(sql,api,now=Math.floor(Date.now()/1000)){
 const room=fxRoom();
 if(!room||!process.env.ORLENA_TOKEN||!dueWeek(now,0))return;
 const [bot]=await sql`SELECT enabled FROM sc_bot_config WHERE singleton`;
 if(!bot?.enabled)return;
 const cfg=await settings(sql),start=dueWeek(now,cfg.minute);
 if(!cfg.enabled||!start)return;
 const key='free-week:'+start;
 const [sent]=await sql`SELECT state FROM sc_telegram_delivery WHERE destination=${room} AND delivery_key=${key}`;
 if(sent&&sent.state!=='rejected')return;
 return deliver(sql,api,room,key,'sendMessage',{text:await message(sql,start,now)});
}
export const recapHelp=['Rekap sinyal gratis • Admin','/rekap status — cek otomatis dan jam','/rekap on — aktifkan','/rekap off — matikan','/rekap jam 23:00 — atur Minggu WIB','/rekap lihat — pratinjau minggu ini','/rekap lihat lalu — pratinjau minggu lalu','/rekap kirim — kirim ke SimpleCuan FX','/rekap kirim lalu — kirim minggu lalu','Pengiriman manual tetap bisa saat otomatis mati. Satu laporan per minggu.'].join('\n');
export async function recapCommand(sql,api,args,now=Math.floor(Date.now()/1000)){
 const [op,arg,extra]=args;
 if(!['status','on','off','jam','lihat','kirim'].includes(op)||extra||arg&&op!=='jam'&&(!['lihat','kirim'].includes(op)||arg!=='lalu'))return recapHelp;
 if(op==='lihat'||op==='kirim'){
  const start=dateShift(monday(day(now)),arg==='lalu'?-7:0);
  const text=await message(sql,start,now);
  if(op==='lihat')return text;
  const room=fxRoom();
  if(!room)return 'SimpleCuan FX belum dikonfigurasi.';
  const status=await deliver(sql,api,room,'free-week:'+start,'sendMessage',{text});
  return status==='sent'?'Rekap terkirim ke SimpleCuan FX.':status==='skipped'?'Pengiriman sudah tercatat. Cek grup FX.':'Pengiriman gagal atau belum terkonfirmasi.';
 }
 let cfg=await settings(sql);
 if(op==='jam'){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(arg??''))return 'Gunakan /rekap jam 23:00 (WIB).';
  const [h,m]=arg.split(':').map(Number);
  [cfg]=await sql`INSERT INTO sc_free_recap(singleton,minute) VALUES(true,${h*60+m}) ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute RETURNING *`;
 }else if(op==='on'||op==='off'){
  [cfg]=await sql`INSERT INTO sc_free_recap(singleton,enabled) VALUES(true,${op==='on'}) ON CONFLICT(singleton) DO UPDATE SET enabled=excluded.enabled RETURNING *`;
 }
 const pad=n=>String(n).padStart(2,'0');
 return 'Rekap otomatis '+(cfg.enabled?'aktif':'nonaktif')+' · Minggu '+pad(Math.floor(cfg.minute/60))+':'+pad(cfg.minute%60)+' WIB · '+(fxRoom()?'SimpleCuan FX':'FX belum dikonfigurasi');
}
