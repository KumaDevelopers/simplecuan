"use client";
import {useState,type FormEvent} from 'react';
import {TicketCheck,ArrowRight,ArrowLeft,Send} from 'lucide-react';
import type {SessionState} from '../server/member-auth';
import {siteRequest,formatDate} from './sc-shared';
import {useRouter} from 'next/navigation';
import PublicHeader from './sc-public-header';
import {logoutAnimated} from './sc-session-watch';

export type Offer={target:number;bot:string;group?:string;available:boolean};
export default function FreeAccessPage({state,offer}:{state:SessionState;offer:Offer}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(''),[signup,setSignup]=useState(false);
 const router=useRouter();
 const account=state.user?.username;
 const blocked=state.user?.role==='admin'||(account&&!state.expiresAt);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy||blocked)return;
  if(!account&&!signup){setSignup(true);return}
  const form=e.currentTarget;
  setBusy(true);setError('');
  try{
   const result=await siteRequest<{signup:boolean;expiresAt:string}>('/api/claim-code',{...Object.fromEntries(new FormData(form)),account});
   form.reset();
   setDone('Akses penuh aktif sampai '+formatDate(result.expiresAt)+' WIB.');
   if(!result.signup)router.refresh();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <div className="sc sc-membership">
 <PublicHeader page="packages" user={state.user} expired={state.reason==='expired'} onLogout={()=>void logoutAnimated().catch(e=>setError(e.message))}/>
 <main className="wrap orlena-free">
 <a className="free-back" href="/paket"><ArrowLeft size={18}/> Kembali ke paket</a>
 <div className="sc-package-intro"><span className="sc-promo-tag"><TicketCheck size={17}/> AKSES GRATIS 7 HARI</span><h1>Selamat!</h1><p>Kamu Berhak Mendapatkan Akses 1 Minggu Secara Gratis</p></div>
 <section className="panel orlena claim-box free-guide"><h2>Cara Mendapatkan Kode Unik</h2>
   <ol><li>Gabung ke {offer.group?<a href={offer.group} target="_blank" rel="noopener noreferrer">SimpleCuan Chat</a>:'SimpleCuan Chat'} di Telegram. Buka OrlenaBot dan tekan <b>Start</b>.</li>
   <li>Di SimpleCuan Chat, ketik <b>/invite</b> (tautan dikirim ke chat pribadi) dan bagikan tautan pribadi ke {offer.target} teman baru. Mereka harus masuk lewat tautan itu dan tetap di grup saat ditukar.</li>
   <li>Cek <b>/status</b>, lalu ketik <b>/redeem</b> di grup. OrlenaBot mengirim kode secara pribadi.</li>
   <li>Masukkan kode di sini. Masuk dulu jika ingin menambah masa aktif akun lama.</li></ol>
   {offer.available?<a className="outline" href={offer.bot} target="_blank" rel="noopener noreferrer"><Send size={16}/> Buka OrlenaBot</a>:<small>Program undangan belum aktif. Kode yang sudah diterbitkan tetap bisa diklaim.</small>}
 </section>
 <section id="kode-unik" className="panel orlena claim-box">
  <h2>Masukkan Kode Unik</h2>
  <p>Setiap kode hanya bisa diklaim sekali.</p>
  <p>{blocked?'Kode tersedia untuk akun member dengan masa aktif terbatas.':account?'Tambahkan 7 hari untuk '+account+'. Sisa masa aktif tetap tersimpan.':'Sudah punya akun? Masuk terlebih dahulu untuk memperpanjang akses.'}</p>
  {!account&&<a href="/masuk?next=/paket/gratis">Masuk ke akun member</a>}
  {done?<div role="status"><b>{done}</b> <a href={account?'/portal/beranda':'/masuk'}>{account?'Buka portal':'Masuk ke akun baru'} →</a>{account&&<button onClick={()=>setDone('')}>Klaim kode lain</button>}</div>:
   <form onSubmit={submit} method="post" autoComplete="off">
    <div className="claim-line"><input name="code" aria-label="Masukkan Kode SimpleCuan" required maxLength={40} placeholder="Masukkan Kode SimpleCuan" disabled={!!blocked} spellCheck={false}/>
    {(!signup||account)&&<button className="solid" disabled={busy||!!blocked}>{busy?'Memeriksa…':'Klaim Kode'} <ArrowRight size={17}/></button>}</div>
    {!account&&signup&&<><p>Sudah punya akun? <a href="/masuk?next=/paket/gratis">Masuk untuk memperpanjang</a> atau buat akun baru di bawah.</p>
    <div className="claim-line"><input aria-label="Username baru" placeholder="Username baru" name="username" required minLength={3} maxLength={32} autoComplete="username"/>
    <input type="password" aria-label="Kata sandi baru" placeholder="Kata sandi minimal 10 karakter" name="password" required minLength={10} maxLength={128} autoComplete="new-password"/>
    <button className="solid" disabled={busy}>{busy?'Memproses…':'Buat akun & klaim'}</button></div></>}
    {error&&<p role="alert" className="sc-error">{error}</p>}
   </form>}
 </section>
 </main></div>;
}
