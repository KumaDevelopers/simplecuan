"use client";
import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {getPlan,rupiah} from '../lib/membership.mjs';
import type {Order} from '../server/renewals';
import {formatDate,siteRequest} from './sc-shared';
export default function RenewalAdmin(){
 const [orders,setOrders]=useState<Order[]>([]),[online,setOnline]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function refresh(){const data=await siteRequest<{orders:Order[];online:boolean}>('/api/renewal');setOrders(data.orders);setOnline(data.online);}
 useEffect(()=>{void refresh().catch(e=>setMessage(e.message));const timer=setInterval(()=>void refresh().catch(()=>{}),20000);return()=>clearInterval(timer);},[]);
 async function mutate(id:string,action:string){setBusy(true);setMessage('');try{await siteRequest('/api/renewal',{id,action});await refresh();setMessage('Status diperbarui.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 return <div className="panel sc-package-history sc-renewal-admin"><div className="row"><div><h2>Pesanan perpanjangan</h2><small>{online?'Pembayaran online dikonfigurasi':'Mode konfirmasi manual'}</small></div><button className="outline" disabled={busy} onClick={()=>void refresh().catch(e=>setMessage(e.message))}><RefreshCw size={16}/> Segarkan</button></div>{message&&<p role="status">{message}</p>}{!orders.length&&<p>Belum ada pesanan.</p>}{orders.map(o=><div className="sc-order-row" key={o.id}><div><b>{o.username} · {getPlan(o.plan)?.name} · {rupiah(o.amount)}</b><small>{formatDate(o.created_at)} WIB · {o.id}</small><p>{o.status} · {o.provider}</p></div><div className="row">{o.provider==='manual'&&['pending','review'].includes(o.status)&&!o.paid_at?<><button className="solid" disabled={busy} onClick={()=>{if(confirm('Pastikan dana Rp'+o.amount.toLocaleString('id-ID')+' sudah diterima untuk '+o.username+'. Konfirmasi pembayaran?'))void mutate(o.id,'approve')}}>Konfirmasi bayar</button><button className="outline" disabled={busy} onClick={()=>{if(confirm('Batalkan pesanan?'))void mutate(o.id,'cancel')}}>Batalkan</button></>:o.provider!=='manual'?<button className="outline" disabled={busy} onClick={()=>void mutate(o.id,'check')}>Cek Midtrans</button>:null}</div></div>)}</div>;
}
