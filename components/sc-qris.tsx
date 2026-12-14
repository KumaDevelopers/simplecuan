"use client";
import {useState,useEffect} from 'react';
import {getPlan,rupiah} from '../lib/membership.mjs';
type Invoice={id:string;customer?:string;plan:string;amount:number;kind:string;status:string;created_at:string};
export default function Qris({order,busy,report,cancel}:{order:Invoice;busy:boolean;report:()=>void;cancel:()=>void}){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{if(order.status!=='reserved')return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[order.status]);
 const remaining=Math.max(0,Math.ceil((Date.parse(order.created_at)+600000-now)/1000));
 const expired=order.status==='expired'||(order.status==='reserved'&&!(remaining>0));
 const [requested,setRequested]=useState('');
 const signup=order.kind==='signup';
 const valid=!requested||(/^[a-z0-9_.-]{3,32}$/i.test(requested)&&requested.toLowerCase()!=='admin');
 const message=['Halo Admin SimpleCuan, saya sudah transfer melalui QRIS FunkaRevon.',
  'Pesanan: '+order.id,'Nama: '+(order.customer||'-'),'Jenis: '+(order.kind==='renewal'?'Perpanjangan':'Pendaftaran'),
  'Paket: '+getPlan(order.plan)?.name,'Nominal: '+rupiah(order.amount),
  ...(signup?['Mohon bantu aktivasi akun dan pandu saya membuat username serta password di halaman checkout.',...(requested&&valid?['Username yang diminta: '+requested.toLowerCase()]:[])]:['Mohon perpanjang akses akun saya.']),
  'Saya lampirkan bukti transfer. Mohon cek pembayarannya. Terima kasih.'].join('\n');
 const contact=signup&&!valid&&!expired?<button className="solid" disabled>Konfirmasi ke Admin</button>:<a className="solid" target="_blank" rel="noopener noreferrer" href={'https://wa.me/6281221922139?text='+encodeURIComponent(message)}>Konfirmasi ke Admin</a>;
 return <div className="sc-qr">{expired?<><h2>Waktu pembayaran habis</h2><p>Jika sudah transfer, jangan bayar lagi. Lampirkan bukti transfer di WhatsApp.</p>{contact}<a href="/paket">Kembali ke paket</a></>:order.status==='pending'?<>
 <h2>Menunggu verifikasi admin</h2><p role="status">Mohon berikan bukti screenshot transfer kepada admin.</p>
 {signup?<div className="sc-username-request">
 <label htmlFor="qr-user">Request username (opsional)</label>
 <input id="qr-user" value={requested} onChange={e=>setRequested(e.target.value.trim())} maxLength={32} placeholder="Username pilihanmu" autoComplete="off" autoCapitalize="none" aria-invalid={!valid}/>
 {!valid&&<small role="alert">Gunakan 3–32 huruf, angka, titik, garis bawah, atau tanda hubung. Nama admin dicadangkan.</small>}
 <p>Minta bantuan admin untuk aktivasi username dan password. Setelah pembayaran diverifikasi, buat username yang tersedia dan password sendiri di halaman ini. Jangan kirim password atau kode pemulihan lewat WhatsApp.</p></div>:<p>Akun lama tetap digunakan untuk perpanjangan.</p>}<p>Lampirkan gambar di WhatsApp sebelum mengirim pesan. Setelah diverifikasi, kembali ke halaman ini untuk melanjutkan.</p>{contact}</>:<>
 <h2>Bayar Manual</h2><p>Scan QRIS FunkaRevon dan masukkan nominal berikut</p><strong>{rupiah(order.amount)}</strong>
 <small>Sisa waktu {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</small>
 <img src="/qris-funkarevon.png" alt="QRIS FunkaRevon, NMID ID1023267226844" width="1136" height="1600"/>
 <a download href="/qris-funkarevon.png">Unduh QRIS</a>
 <button type="button" className="solid" disabled={busy} onClick={report}>Sudah Dibayar</button>
 <button type="button" className="outline" disabled={busy} onClick={cancel}>Batalkan pesanan</button></>}</div>;
}
