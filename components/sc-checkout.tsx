"use client";
import Qris from './sc-qris';
import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,CheckCircle2,Copy,CreditCard,QrCode,LockKeyhole,RefreshCw,ShieldCheck} from 'lucide-react';
import type {SessionState} from '../server/member-auth';
import {getPlan,rupiah} from '../lib/membership.mjs';
import {siteRequest} from './sc-shared';
import PublicHeader from './sc-public-header';
import {logoutAnimated} from './sc-session-watch';
type Order={signupPrepared?:boolean;requestedUsername?:string|null;manual?:boolean;customer?:string;created_at:string;id:string;plan:string;amount:number;kind:'signup'|'renewal';status:string;checkout_url:string|null;username:string|null};
type Reply={order?:Order;url?:string;recovery?:string;online?:boolean;lastOrder?:Order|null};
export default function Checkout({state,initialPlan,initialOrder}:{state:SessionState;initialPlan:string;initialOrder:string}){
 const [order,setOrder]=useState<Order|null>(null),[recovery,setRecovery]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[ready,setReady]=useState(false),[online,setOnline]=useState(false),[showRecover,setShowRecover]=useState(!!initialOrder),[copied,setCopied]=useState(false),[recent,setRecent]=useState<Order|null>(null);
 const plan=getPlan(order?.plan||initialPlan),member=state.user?.role==='member';
 const id=order?.id||initialOrder;
 useEffect(()=>{let mounted=true;const url=initialOrder?'/api/checkout?order='+encodeURIComponent(initialOrder):'/api/checkout';siteRequest<Reply>(url).then(data=>{if(mounted){if(data.order)setOrder(data.order);setOnline(!!data.online);if(data.recovery)setRecovery(data.recovery);if(data.lastOrder)setRecent(data.lastOrder);setShowRecover(!data.order&&!!initialOrder);}}).catch(e=>{if(mounted)setError(e.message);}).finally(()=>{if(mounted)setReady(true);});return()=>{mounted=false};},[initialOrder]);
 useEffect(()=>{if(!order||!['reserved','pending'].includes(order.status))return;const timer=setInterval(()=>{void siteRequest<Reply>('/api/checkout',{action:'check',id:order.id},'POST',25000).then(r=>{if(r.order)setOrder(old=>old?.status==='completed'?old:r.order!)}).catch(()=>{});},12000);return()=>clearInterval(timer);},[order?.id,order?.status]);
 async function send(payload:object){if(busy)return;setBusy(true);setError('');try{const r=await siteRequest<Reply>('/api/checkout',payload,'POST',25000);if(r.order){setOrder(r.order);setShowRecover(false);window.history.replaceState(null,'','/checkout?order='+r.order.id);}if(r.recovery)setRecovery(r.recovery);if(r.url)location.assign(r.url);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function form(event:FormEvent<HTMLFormElement>,action:string){event.preventDefault();const fields=Object.fromEntries(new FormData(event.currentTarget));void send({action,id,plan:plan?.id,...fields});}
 function recover(event:FormEvent<HTMLFormElement>){event.preventDefault();const [invoice,token]=code.trim().split('.');void send({action:'recover',id:invoice,token});}
 const status=order?.status;
 // The editable draft stays in this tab; explicitly submitting it saves the registration server-side.
 const [draft,setDraft]=useState<{id:string;username:string;password:string;confirm:string}|null>(null);
 const credentials=order?.manual&&draft?.id===order.id?draft:null;
 useEffect(()=>{
  if(status!=='pending'&&status!=='paid')setDraft(null);
 },[status,order?.id]);
 async function prepareSignup(fields:{username:string;password:string;confirm:string}){
  if(!order||busy)return false;
  setBusy(true);setError('');
  try{
   await siteRequest('/api/checkout',{action:'prepare_signup',id:order.id,...fields},'POST',25000);
   setOrder(old=>old?.id===order.id?{...old,signupPrepared:true,requestedUsername:fields.username}:old);
   return true;
  }catch(e){setError((e as Error).message);return false}finally{setBusy(false)}
 }
 const steps=[['Data pelanggan',!!order],['Pembayaran',!!order&&['paid','completed'].includes(order.status)],['Aktivasi',status==='completed']] as const;
 return <div className="sc sc-membership sc-checkout"><PublicHeader page="packages" user={state.user} expired={state.reason==='expired'} onLogout={()=>void logoutAnimated().catch(e=>setError(e.message))}/><main className="wrap sc-checkout-main">
 <a className="sc-checkout-back" href="/paket"><ArrowLeft size={16}/> Paket member</a><h1>{status==='completed'?'Aktivasi selesai':status==='paid'?'Buat akun SimpleCuan':'Pembayaran member'}</h1>
 <div className="sc-checkout-steps">{steps.map(([label,done],i)=><div key={label} data-done={done}><span>{done?<CheckCircle2 size={18}/>:i+1}</span>{label}</div>)}</div>
 <div className="sc-checkout-grid"><section className="panel sc-checkout-card">
 {!ready?<p>Memeriksa pesanan…</p>:!order?<>{plan&&!showRecover?<><h2>Data pelanggan</h2><p className="note">Data digunakan untuk transaksi dan aktivasi akun.</p><form onSubmit={e=>form(e,'create')}>
 <label htmlFor="checkout-name">Nama lengkap</label><input id="checkout-name" name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Nama lengkap"/>
 <label htmlFor="checkout-phone">Nomor WhatsApp</label><input id="checkout-phone" name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="08xxxxxxxxxx"/>
 <label htmlFor="checkout-email">Email</label><input id="checkout-email" name="email" type="email" autoComplete="email" required maxLength={120} placeholder="nama@email.com"/>
 <button className="solid" disabled={busy}>{busy?'Memproses…':'Lanjut pembayaran'} <ArrowRight size={17}/></button></form>{!online&&<p className="sc-error">Pembayaran manual QRIS tersedia.</p>}</>:null}
 {recent&&<a className="outline" href={'/checkout?order='+recent.id}>Buka pesanan terakhir <ArrowRight size={16}/></a>}<button className="outline sc-recovery-toggle" type="button" onClick={()=>setShowRecover(v=>!v)}>{showRecover?'Kembali':'Pulihkan pesanan sebelumnya'}</button>{(showRecover||!plan)&&<form onSubmit={recover}><label htmlFor="checkout-code">Kode pemulihan pesanan</label><input id="checkout-code" value={code} onChange={e=>setCode(e.target.value)} required autoComplete="off" spellCheck={false}/><button className="solid" disabled={busy}>Buka pesanan</button></form>}</>:
 <><small className="sc-checkout-invoice">{order.id}</small>
 {status==='reserved'&&<><h2>{order.manual?'Pembayaran QRIS':'Konfirmasi pembayaran'}</h2><p>Slot disimpan selama 10 menit. Pilih satu metode pembayaran.</p>{recovery&&<div className="sc-checkout-recovery"><b>Simpan kode pemulihan pribadi</b><p>Gunakan jika browser atau perangkat berubah. Jangan bagikan kode ini.</p><code>{recovery}</code><button type="button" className="outline" onClick={()=>void navigator.clipboard.writeText(recovery).then(()=>setCopied(true)).catch(()=>setCopied(false))}><Copy size={15}/>{copied?'Tersalin':'Salin kode'}</button></div>}{!order.manual&&<>{online&&<button className="solid" disabled={busy} onClick={()=>void send({action:'pay',id:order.id})}><CreditCard size={18}/> Bayar dengan DOKU</button>}<button className="solid" disabled={busy} onClick={()=>void send({action:'manual',id:order.id})}><QrCode size={18} aria-hidden="true"/> Bayar Manual</button><button className="outline" disabled={busy} onClick={()=>void send({action:'cancel',id:order.id})}>Batalkan pesanan</button></>}</>}
 {order.manual&&['reserved','pending','expired'].includes(order.status)&&<Qris order={order} draft={credentials} onPrepare={prepareSignup} onDraft={fields=>setDraft({...fields,id:order.id})} busy={busy} report={()=>void send({action:'reported',id:order.id})} cancel={()=>void send({action:'cancel',id:order.id})}/>}
 {!order.manual&&status==='pending'&&<><h2>Menunggu pembayaran</h2><p>Setelah pembayaran dikonfirmasi DOKU, halaman ini akan diperbarui otomatis. Jangan membuat pembayaran ganda.</p>{order.checkout_url&&<button className="solid" disabled={busy} onClick={()=>void send({action:'pay',id:order.id})}>Lanjut ke DOKU <ArrowRight size={17}/></button>}<button className="outline" disabled={busy} onClick={()=>void send({action:'check',id:order.id})}><RefreshCw size={16}/> Cek status pembayaran</button></>}
 {status==='paid'&&order.kind==='signup'&&<><div className="sc-checkout-success"><CheckCircle2 size={22}/> Pembayaran berhasil diverifikasi</div><h2>{credentials?'Periksa data dan aktifkan akun':'Buat username dan kata sandi'}</h2><form onSubmit={e=>{const fields=new FormData(e.currentTarget);if(fields.get('password')!==fields.get('confirm')){e.preventDefault();setError('Konfirmasi kata sandi tidak sama.');return;}form(e,'claim');}}><label htmlFor="checkout-user">Username</label><input id="checkout-user" name="username" defaultValue={credentials?.username??""} required minLength={3} maxLength={32} pattern={"[a-zA-Z0-9_.\\-]{3,32}"} autoComplete="username" autoCapitalize="none" spellCheck={false}/><label htmlFor="checkout-password">Kata sandi</label><input id="checkout-password" name="password" defaultValue={credentials?.password??""} type="password" required minLength={10} maxLength={128} autoComplete="new-password"/><label htmlFor="checkout-confirm">Konfirmasi kata sandi</label><input id="checkout-confirm" name="confirm" defaultValue={credentials?.confirm??""} type="password" required minLength={10} maxLength={128} autoComplete="new-password"/><button className="solid" disabled={busy}><LockKeyhole size={17}/> Aktifkan akun</button></form></>}
 {status==='completed'&&<><div className="sc-checkout-success"><CheckCircle2 size={24}/> {order.kind==='renewal'?'Masa aktif diperpanjang':'Akun berhasil dibuat'}</div><p>{order.kind==='signup'?`Username: ${order.username||''}. Silakan masuk dengan kata sandi yang baru dibuat.`:'Akses member sudah diperbarui.'}</p><a className="solid" href={order.kind==='renewal'?'/portal/beranda':'/masuk'}>{order.kind==='renewal'?'Buka portal':'Masuk'} <ArrowRight size={17}/></a></>}
 {!order.manual&&status==='expired'&&<><h2>Pesanan kedaluwarsa</h2><p>Jika sudah membayar, periksa status dahulu sebelum membuat pesanan baru.</p><button className="outline" disabled={busy} onClick={()=>void send({action:'check',id:order.id})}>Cek status</button><a className="solid" href="/paket">Kembali ke paket</a></>}
 {['review','refunded'].includes(status||'')&&<><h2>Pesanan perlu diperiksa</h2><p>Simpan nomor pesanan untuk pemeriksaan oleh admin. Jangan membayar ulang.</p></>}
 </>}{error&&<p className="sc-error" role="alert">{error}</p>}</section>
 <aside className="panel sc-checkout-card sc-checkout-summary"><h2>Ringkasan pesanan</h2>{plan?<><p>SimpleCuan Member · {plan.name}</p><div className="sc-plan-price">{rupiah(order?.amount??plan.price)}</div><small>{plan.id==='lifetime'?'Akses tanpa batas waktu':`Akses ${plan.name.toLowerCase()}`}</small></>:<p>Pilih paket atau pulihkan pesanan.</p>}<div className="sc-plan-line"/><p><ShieldCheck size={20}/> {order?.manual||!online?'QRIS FunkaRevon':'DOKU atau QRIS manual'}</p><small>{member?'Durasi baru ditambahkan setelah pembayaran terverifikasi.':'Akun dibuat setelah pembayaran terverifikasi.'}</small></aside></div></main></div>;
}
