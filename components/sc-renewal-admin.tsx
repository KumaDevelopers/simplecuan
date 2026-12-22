"use client";
import AdminPassword from "./sc-admin-password";
import {useEffect,useState} from 'react';
import {RefreshCw,Search,ReceiptText} from 'lucide-react';
import {getPlan,rupiah} from '../lib/membership.mjs';
import type {Order} from '../server/renewals';
import {formatDate,siteRequest} from './sc-shared';
type DokuRow={requested_username?:string|null;signup_prepared?:boolean;password_available?:boolean;id:string;plan:string;amount:number;mode:string;kind:string;owner_username:string|null;customer_name:string;customer_email:string;customer_phone:string;status:string;created_at:string;paid_at:string|null};
const statuses:Record<string,string>={pending:'Menunggu verifikasi',reserved:'Menunggu bayar',paid:'Sudah dibayar',completed:'Selesai',expired:'Kedaluwarsa',review:'Perlu diperiksa',refunded:'Dikembalikan'};
export default function RenewalAdmin(){
 const [search,searchFor]=useState(''),[filter,choose]=useState('');
 const [page,go]=useState(0);
 const [orders,setOrders]=useState<Order[]>([]),[doku,setDoku]=useState<DokuRow[]>([]),[online,setOnline]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function refresh(){const data=await siteRequest<{orders:Order[];online:boolean}>('/api/renewal');setOrders(data.orders);setOnline(data.online);const result=await siteRequest<{orders:DokuRow[]}>('/api/checkout?admin=1');setDoku(result.orders);}
 useEffect(()=>{void refresh().catch(e=>setMessage(e.message));const timer=setInterval(()=>void refresh().catch(()=>{}),20000);return()=>clearInterval(timer);},[]);
 async function mutate(id:string,action:string){setBusy(true);setMessage('');try{await siteRequest('/api/renewal',{id,action});await refresh();window.dispatchEvent(new Event('sc-members-changed'));setMessage('Status diperbarui.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function dokuAction(id:string,action:string,fields:object={}){setBusy(true);setMessage('');try{await siteRequest('/api/checkout',{id,action,...fields,confirmed:action==='admin_close_unpaid'||action==='admin_manual'},'POST',25000);await refresh();window.dispatchEvent(new Event('sc-members-changed'));setMessage('Status diperbarui.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 const matches=doku.filter(o=>(!filter||o.status===filter)&&[o.id,o.customer_name,o.customer_email,o.customer_phone,o.requested_username,o.owner_username].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const current=Math.min(page,Math.max(0,Math.ceil(matches.length/10)-1));
 return <><section className="panel acu acu-orders">
 <div className="acu-head"><div className="acu-person"><span className="acu-avatar"><ReceiptText size={21}/></span><div><h2>Pesanan DOKU &amp; QRIS</h2><small>{matches.length} pesanan · {doku.filter(o=>o.status==='pending'&&o.mode==='manual').length} menunggu verifikasi QRIS</small></div></div>
 <button className="outline" disabled={busy} aria-label="Segarkan pesanan" onClick={()=>void refresh().catch(e=>setMessage(e.message))}><RefreshCw size={16}/> Segarkan</button></div>
 <div className="acu-tools"><label><Search size={17}/><input type="search" aria-label="Cari pesanan" placeholder="Cari nama, akun, email, atau ID" value={search} onChange={e=>{searchFor(e.target.value);go(0)}}/></label>
 <select aria-label="Status pesanan" value={filter} onChange={e=>{choose(e.target.value);go(0)}}><option value="">Semua status</option>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 {message&&<p role="status">{message}</p>}{!matches.length&&<p>Tidak ada pesanan yang cocok.</p>}
 {matches.slice(current*10,current*10+10).map(o=><div className="acu-order" key={o.id}>
 <div className="acu-line"><strong>{o.customer_name}</strong><span className="acu-badge" data-state={o.status}>{o.mode!=='manual'&&o.status==='pending'?'Menunggu pembayaran':statuses[o.status]||o.status}</span></div>
 <div className="acu-price">{rupiah(o.amount)}</div>
 <div className="acu-details"><b>{o.mode==='manual'?'QRIS':'DOKU'} · {o.kind==='signup'?'Pendaftaran':'Perpanjangan'} · {getPlan(o.plan)?.name}</b>
 <small>{o.customer_email} · {o.customer_phone}</small><small>{formatDate(o.created_at)} WIB</small><small className="acu-id">{o.id}</small></div>
 <div className="acu-request">
 <div><small>{o.requested_username?'Username pilihan':'Username'}</small><b>{o.requested_username||o.owner_username||'Belum tercatat'}</b></div>
 {o.kind==='signup'&&o.status==='pending'&&o.mode==='manual'&&o.signup_prepared?
 <AdminPassword available={!!o.password_available} identity={o.id+':'+o.requested_username} endpoint="/api/checkout" payload={{action:'admin_reveal_signup',id:o.id}}/>:
 <div><small>Password</small>{o.owner_username?<a href={'#member-'+o.owner_username}>Lihat di akun member</a>:<span>{o.status==='expired'?'Tidak tersimpan':'Belum tercatat'}</span>}</div>}</div>
 {o.mode==='manual'&&o.kind==='signup'&&o.status==='pending'&&<div className="acu-edit">
  <details><summary>{o.signup_prepared?'Ubah data pendaftaran':'Isi data dari WhatsApp'}</summary><form className="fields" onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));void dokuAction(o.id,'admin_prepare_signup',data);e.currentTarget.reset()}}>
    <label>Username<input name="username" defaultValue={o.requested_username??''} required minLength={3} maxLength={32}/></label>
    <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128}/></label>
    <button type="submit" className="outline" disabled={busy}>Simpan data akun</button>
  </form></details>
 </div>}<div className="row acu-actions">{o.mode==='manual'&&o.status==='pending'&&<button className="solid" disabled={busy||(o.kind==='signup'&&!o.signup_prepared)} onClick={()=>{if(confirm('Sudah cek mutasi QRIS FunkaRevon dan mencocokkan dana '+rupiah(o.amount)+' dengan '+o.id+'? Pastikan transaksi belum digunakan untuk pesanan lain.'))void dokuAction(o.id,'admin_manual')}}>Verifikasi QRIS</button>}{o.mode!=='manual'&&['pending','expired','review'].includes(o.status)&&<button className="outline" disabled={busy} onClick={()=>void dokuAction(o.id,'admin_check')}>Cek DOKU</button>}{['reserved','pending'].includes(o.status)&&<button className="outline" disabled={busy} onClick={()=>{if(confirm(o.mode==='manual'?'Pastikan dana belum masuk di mutasi QRIS. Tutup pesanan?':'Pastikan invoice sudah dibatalkan/kedaluwarsa dan tidak dibayar di dashboard DOKU. Lepaskan reservasi?'))void dokuAction(o.id,'admin_close_unpaid')}}>Tutup belum bayar</button>}</div></div>)}
 {matches.length>10&&<div className="acu-head"><button className="outline" disabled={!current} onClick={()=>go(current-1)}>Sebelumnya</button><small>{current+1} / {Math.ceil(matches.length/10)}</small><button className="outline" disabled={(current+1)*10>=matches.length} onClick={()=>go(current+1)}>Berikutnya</button></div>}</section><div className="panel sc-package-history sc-renewal-admin"><div className="row"><div><h2>Pesanan perpanjangan lama</h2><small>{online?'Pembayaran online dikonfigurasi':'Mode konfirmasi manual'}</small></div><button className="outline" disabled={busy} onClick={()=>void refresh().catch(e=>setMessage(e.message))}><RefreshCw size={16}/> Segarkan</button></div>{message&&<p role="status">{message}</p>}{!orders.length&&<p>Belum ada pesanan.</p>}{orders.map(o=><div className="sc-order-row" key={o.id}><div><b>{o.username} · {getPlan(o.plan)?.name} · {rupiah(o.amount)}</b><small>{formatDate(o.created_at)} WIB · {o.id}</small><p>{o.status} · {o.provider}</p></div><div className="row">{o.provider==='manual'&&['pending','review'].includes(o.status)&&!o.paid_at?<><button className="solid" disabled={busy} onClick={()=>{if(confirm('Pastikan dana Rp'+o.amount.toLocaleString('id-ID')+' sudah diterima untuk '+o.username+'. Konfirmasi pembayaran?'))void mutate(o.id,'approve')}}>Konfirmasi bayar</button><button className="outline" disabled={busy} onClick={()=>{if(confirm('Batalkan pesanan?'))void mutate(o.id,'cancel')}}>Batalkan</button></>:o.provider!=='manual'?<button className="outline" disabled={busy} onClick={()=>void mutate(o.id,'check')}>Cek Midtrans</button>:null}</div></div>)}</div></>;
}
