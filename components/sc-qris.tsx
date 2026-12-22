"use client";
import {useState,useEffect} from 'react';
import {getPlan,rupiah} from '../lib/membership.mjs';
type Invoice={id:string;customer?:string;plan:string;amount:number;kind:string;status:string;created_at:string;signupPrepared?:boolean;requestedUsername?:string|null};
type Draft={username:string;password:string;confirm:string};
export default function Qris({order,busy,report,cancel,draft,onDraft,onPrepare}:{order:Invoice;onPrepare:(fields:Draft)=>Promise<boolean>;draft:Draft|null;onDraft:(fields:Draft)=>void;busy:boolean;report:()=>void;cancel:()=>void}){
 const [now,setNow]=useState(()=>Date.now());
 const [saving,setSaving]=useState(false),[savedLink,setSavedLink]=useState('');
 useEffect(()=>{if(order.status!=='reserved')return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[order.status]);
 const remaining=Math.max(0,Math.ceil((Date.parse(order.created_at)+600000-now)/1000));
 const expired=order.status==='expired'||(order.status==='reserved'&&!(remaining>0));
 const fields=draft??{username:'',password:'',confirm:''};
 const {username:requested,password,confirm}=fields;
 const signup=order.kind==='signup';
 const usernameOk=(/^[a-z0-9_.-]{3,32}$/i.test(requested)&&requested.toLowerCase()!=='admin');
 const valid=usernameOk&&password.length>=10&&password.length<=128&&password===confirm;
 const message=(includePassword=false)=>['Halo Admin SimpleCuan, saya sudah transfer melalui QRIS FunkaRevon.',
  'Pesanan: '+order.id,'Nama: '+(order.customer||'-'),'Jenis: '+(order.kind==='renewal'?'Perpanjangan':'Pendaftaran'),
  'Paket: '+getPlan(order.plan)?.name,'Nominal: '+rupiah(order.amount),
  ...(expired?['Mohon periksa transfer untuk pesanan yang kedaluwarsa.']:signup?['Mohon verifikasi pembayaran untuk aktivasi akun saya.','Username yang diminta: '+requested.toLowerCase(),...(includePassword?['Password: '+password]:[])]:['Mohon perpanjang akses akun saya.']),
  'Saya lampirkan bukti transfer. Mohon cek pembayarannya. Terima kasih.'].join('\n');
 const whatsapp=(text:string)=>'https://wa.me/6281221922139?text='+encodeURIComponent(text);
 const sendSignup=async()=>{
  if(!signup||!valid||expired||order.status!=='pending'||saving||busy)return;
  // Reserve a tab during the click; waiting for the server can otherwise block a popup.
  const tab=window.open('about:blank','_blank');
  if(tab)tab.opener=null;
  setSaving(true);setSavedLink('');
  try{
   const ok=await onPrepare(fields);
   if(!ok){tab?.close();return}
   const url=whatsapp(message(true));
   if(tab)tab.location.replace(url);
   else setSavedLink(url);
  }catch{tab?.close()}finally{setSaving(false)}
 };
 const contact=signup&&!expired?<button type="button" className="solid" disabled={!valid||saving||busy||order.status!=='pending'} onClick={()=>void sendSignup()}>{saving?'Menyimpan data…':'Konfirmasi ke Admin'}</button>:<a className="solid" target="_blank" rel="noopener noreferrer" href={whatsapp(message())}>Konfirmasi ke Admin</a>;
 return <div className="sc-qr">{expired?<><h2>Waktu pembayaran habis</h2><p>Jika sudah transfer, jangan bayar lagi. Lampirkan bukti transfer di WhatsApp.</p>{contact}<a href="/paket">Kembali ke paket</a></>:order.status==='pending'?<>
 <h2>Menunggu verifikasi admin</h2><p role="status">Mohon berikan bukti screenshot transfer kepada admin.</p>
 {signup?<div className="sc-username-request">
 <b>Username dan password wajib diisi</b>
 <label htmlFor="qr-user">Username</label>
 <input id="qr-user" required minLength={3} maxLength={32} value={requested} onChange={e=>onDraft({...fields,username:e.target.value.trim().toLowerCase()})} placeholder="Username pilihanmu" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!requested&&!usernameOk}/>
 {requested&&!usernameOk&&<small role="alert">Gunakan 3–32 huruf, angka, titik, garis bawah, atau tanda hubung. Nama admin dicadangkan.</small>}
 <label htmlFor="qr-password">Password</label>
 <input id="qr-password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={e=>onDraft({...fields,password:e.target.value})} placeholder="Minimal 10 karakter"/>
 {password&&password.length<10&&<small role="alert">Password minimal 10 karakter.</small>}
 <label htmlFor="qr-confirm">Konfirmasi password</label>
 <input id="qr-confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={confirm} onChange={e=>onDraft({...fields,confirm:e.target.value})} placeholder="Ulangi password"/>
 {confirm&&password!==confirm&&<small role="alert">Konfirmasi password belum cocok.</small>}
 {order.signupPrepared&&<small>Data pendaftaran tersimpan untuk {order.requestedUsername}. Isi kembali hanya jika perlu mengubah data.</small>}
 <p>Username dan password akan disertakan dalam pesan WhatsApp kepada admin. Gunakan password khusus SimpleCuan, jangan gunakan password akun lain. Admin dapat melihat password jika fitur tersebut aktif. Akun otomatis aktif setelah pembayaran diverifikasi.</p></div>:<p>Akun lama tetap digunakan untuk perpanjangan.</p>}<p>Lampirkan gambar di WhatsApp sebelum mengirim pesan. Setelah diverifikasi, kembali ke halaman ini untuk melanjutkan.</p>{contact}{savedLink&&<a className="outline" target="_blank" rel="noopener noreferrer" href={savedLink}>Buka WhatsApp</a>}</>:<>
 <h2>Bayar Manual</h2><p>Scan QRIS FunkaRevon dan masukkan nominal berikut</p><strong>{rupiah(order.amount)}</strong>
 <small>Sisa waktu {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</small>
 <img src="/qris-funkarevon.png" alt="QRIS FunkaRevon, NMID ID1023267226844" width="1136" height="1600"/>
 <a download href="/qris-funkarevon.png">Unduh QRIS</a>
 <button type="button" className="solid" disabled={busy} onClick={report}>Sudah Dibayar</button>
 <button type="button" className="outline" disabled={busy} onClick={cancel}>Batalkan pesanan</button></>}</div>;
}
