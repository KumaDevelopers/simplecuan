"use client";
import {useEffect,useState} from 'react';
import {siteRequest,formatDate} from './sc-shared';
import {Bot,Send,RefreshCw} from 'lucide-react';
type Data={config:Record<string,string|boolean|number>;ready:boolean;username:string;stats:Record<string,string>;history:{owner_id:string;issued_at:string;claimed_at:string|null;claimed_by:string|null;cost:number}[]};
const path='/api/admin/orlena';
export default function OrlenaAdmin(){
 const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[text,setText]=useState('');
 async function load(){setData(await siteRequest<Data>(path))}
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function run(action:string){
  if(busy||action==='announce'&&!confirm('Kirim pengumuman ke seluruh grup SimpleCuan Chat sekarang?'))return;
  setBusy(true);setMessage('');setError('');
  try{
   if(action==='reload'){await load();return}
   const r=await siteRequest<{message:string}>(path,action==='save'?{...data?.config,action}:{action,text},'POST',45000);
   setMessage(r.message);
   if(action==='announce')setText('');
   if(action==='save')await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const c=data?.config;
 function change(key:string,v:string|boolean){setData(d=>d&&({...d,config:{...d.config,[key]:v}}))}
 return <div className="orlena bot-admin">
  <div className="panel"><div className="bot-tools"><b><Bot size={22}/> @{data?.username||'OrlenaBot'}</b>
  <button className="outline" disabled={busy} onClick={()=>run('reload')}><RefreshCw size={15}/> Muat ulang</button>
  <button className="solid" disabled={busy||!data?.ready} onClick={()=>run('connect')}>Pasang webhook</button></div>
  <p>{data?.ready?'Konfigurasi Vercel tersedia. Pasang webhook saat pertama menghubungkan bot.':'Jalankan db/orlena.sql dan lengkapi variabel ORLENA di Vercel.'}</p></div>
  {(error||message||busy)&&<div role="status" className="panel bot-message">{busy?'Memproses…':error||message}</div>}
  {data&&c&&<>
   <div className="bot-grid">{[['links','Tautan pribadi'],['invited','Undangan aktif'],['issued','Kode terbit'],['claimed','Sudah diklaim']].map(([k,label])=><div className="panel" key={k}><small>{label}</small><h2>{data.stats[k]}</h2></div>)}</div>
   <form className="panel" onSubmit={e=>{e.preventDefault();void run('save')}}>
    <h2>Pengaturan bot</h2>
    <div className="bot-tools">{[['enabled','Bot aktif'],['welcome_on','Sambutan'],['referrals','Undangan & penukaran'],['moderation','Moderasi grup']].map(([k,label])=><label key={k}><input type="checkbox" checked={!!c[k]} onChange={e=>change(k,e.target.checked)}/> {label}</label>)}</div>
    <label>Tautan bergabung ke grup (opsional, tampil di halaman publik)<input type="url" placeholder="https://t.me/…" value={String(c.group_url||'')} onChange={e=>change('group_url',e.target.value)}/></label>
    <label>Undangan per kode 7 hari<input type="number" min="1" max="100" required value={String(c.target)} onChange={e=>change('target',e.target.value)}/></label>
    <p>Gunakan <b>{'{nama}'}</b> dan <b>{'{target}'}</b> dalam pesan. Kode ditambahkan otomatis ke pesan pribadi.</p>
    {['welcome','intro','reward','rules'].map((k,i)=><label key={k}>{['Sambutan anggota baru','Pesan /start','Pesan pribadi saat /redeem','Aturan grup /rules'][i]}<textarea rows={3} required maxLength={k==='rules'?1800:900} value={String(c[k])} onChange={e=>change(k,e.target.value)}/></label>)}
    <div className="claim-line">{['button','url'].map((k,i)=><label key={k}>{i?'Tujuan tombol HTTPS':'Teks tombol'}<input required type={i?'url':'text'} maxLength={i?400:60} value={String(c[k])} onChange={e=>change(k,e.target.value)}/></label>)}</div>
    <button className="solid" disabled={busy}>Simpan pengaturan</button>
   </form>
   <div className="panel"><h2>Pengumuman grup</h2><textarea rows={3} aria-label="Isi pengumuman" placeholder="Tulis pengumuman untuk SimpleCuan Chat" maxLength={3500} value={text} onChange={e=>setText(e.target.value)}/><button className="solid" disabled={busy||!text.trim()} onClick={()=>run('announce')}><Send size={16}/> Kirim pengumuman</button></div>
   <div className="panel"><h2>15 kode terakhir</h2>{!data.history.length&&<p>Belum ada kode terbit.</p>}{data.history.map(h=><p key={h.issued_at+h.owner_id}>{formatDate(h.issued_at)} WIB · Telegram {h.owner_id} · {h.cost} undangan · {h.claimed_by?'Diklaim oleh '+h.claimed_by:'Belum diklaim'}</p>)}</div>
  </>}
 </div>
}
