"use client";
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {MemberPassword} from './member-password';
import {Unread} from "./sc-alerts";
import { Gauge, Volume2, Megaphone, Bot, LayoutDashboard, Radio, CalendarDays, ChartNoAxesCombined, Calculator, Sparkles, Newspaper, Activity, Users, CandlestickChart, LogOut, Menu, X, ChevronRight, ArrowLeftRight, CreditCard, MessageCircle } from 'lucide-react';
import { logoutAnimated } from "./sc-session-watch";
import { Brand, ThemeToggle, type User } from './sc-shared';
export const portalSections = [
 {id:'update',label:'Info Update',Icon:Megaphone},
 {id:'beranda',label:'Beranda',Icon:LayoutDashboard},
 {id:'golden',label:'Signal Market',Icon:Sparkles},
 {id:'sentimen',label:'Sentimen Market',Icon:Gauge},
 {id:'prediksi',label:'Prediksi News',Icon:Radio},
 {id:'market',label:'Prediksi Market',Icon:ChartNoAxesCombined},
 {id:'kalender',label:'Kalender ekonomi',Icon:CalendarDays},
 {id:'berita',label:'Berita pasar',Icon:Newspaper},
 {id:'chart',label:'Buka chart',Icon:CandlestickChart},
 {id:'indikator',label:'Indikator',Icon:Activity},
 {id:'kalkulator',label:'Kalkulator Forex',Icon:Calculator},
 {id:'komunitas',label:'Join Komunitas',Icon:Users},
 {id:'support',label:'Need Support',Icon:MessageCircle},
 {id:'suara',label:'Suara',Icon:Volume2},
] as const;
const adminSections = [
 {id:'prediksi',label:'Kelola prediksi',Icon:ChartNoAxesCombined},
 {id:'members',label:'Akun & perangkat',Icon:Users},
 {id:'support',label:'Chat Support',Icon:MessageCircle},
 {id:'orlena',label:'OrlenaBot',Icon:Bot},
] as const;
export default function PortalShell({user,section,admin=false,children}:{user:User;section:string;admin?:boolean;children:ReactNode}) {
 const [open,setOpen]=useState(false);
 const [error,setError]=useState('');
 const links=admin?adminSections:portalSections;
 useEffect(()=>{if(!open)return;const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape)},[open]);
 const quickLinks=admin?adminSections.filter(l=>['prediksi','members','orlena'].includes(l.id)):portalSections.filter(l=>['beranda','golden','sentimen'].includes(l.id));
 const label=links.find(l=>l.id===section)?.label||'Beranda';
 const href=(id:string)=>id==='chart'?'/chart':admin?'/admin?tab='+id:'/portal/'+id;
 async function logout(){try{await logoutAnimated();}catch(e){setError((e as Error).message);}}
 return <div className="sc sc-portal">
  {open&&<button className="sc-portal-overlay" aria-label="Tutup menu" onClick={()=>setOpen(false)}/>}
  <aside className={'sc-portal-sidebar'+(open?' is-open':'')}>
   <div className="sc-portal-brand"><Brand href={admin?'/admin':'/portal/beranda'}/><button className="sc-portal-close" aria-label="Tutup menu" onClick={()=>setOpen(false)}><X size={20}/></button></div>
   <small className="sc-portal-nav-label">{admin?'ADMINISTRASI':'WORKSPACE'}</small>
   <nav aria-label={admin?'Menu admin':'Menu member'} className="sc-portal-nav">
    {links.map(({id,label,Icon})=><Link prefetch={false} href={href(id)} key={id} aria-current={section===id?'page':undefined} onClick={()=>setOpen(false)}><Icon size={18}/><span>{label}</span>{!admin&&<Unread category={id}/>}{section===id&&<ChevronRight size={15} className="sc-portal-chevron"/>}</Link>)}
    {!admin&&<a href="/paket"><CreditCard size={18}/><span>Sisa durasi</span></a>}
    {admin&&<a href="/chart"><CandlestickChart size={18}/><span>Buka chart</span></a>}
   </nav>
   <div className="sc-portal-bottom">
    {user.role==='admin'&&<a className="sc-switch-portal" href={admin?'/portal/beranda':'/admin'}><ArrowLeftRight size={18}/>{admin?'Buka portal member':'Panel admin'}</a>}
    <div className="sc-portal-account"><div className="sc-avatar">{user.username.slice(0,1).toUpperCase()}</div><div><b>{user.username}</b><small>{user.role==='admin'?'Administrator':'Member'}</small></div>{!admin&&user.role==='member'&&<MemberPassword username={user.username}/>}</div>
    <button className="sc-portal-logout" onClick={logout}><LogOut size={18}/> Keluar</button>
   </div>
  </aside>
  <div className="sc-portal-main"><header className="sc-portal-top"><div className="sc-portal-top-inner"><button className="sc-portal-menu" aria-label="Buka menu" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Menu size={22}/></button><div className="sc-portal-breadcrumb"><small>{admin?'Panel admin':'Portal member'}</small><strong>{label}</strong></div><div className="sc-portal-top-actions"><ThemeToggle/><a href="/chart" className="sc-portal-chart"><CandlestickChart size={18}/><span>Chart</span></a></div></div></header>
   <main className="sc-portal-content">{error&&<p className="sc-error" role="alert">{error}</p>}{children}</main>
   <nav className="sc-mobile-bottom" aria-label="Navigasi cepat">{quickLinks.map(({id,label,Icon})=><Link prefetch={false} key={id} href={href(id)} aria-current={section===id?"page":undefined}><Icon size={20}/>{!admin&&<Unread category={id}/>}<span>{admin?(id==='prediksi'?'Prediksi':id==='orlena'?'OrlenaBot':'Akun'):(id==='golden'?'Signal Market':id==='sentimen'?'Sentimen':label)}</span></Link>)}<button aria-expanded={open} aria-label="Menu lainnya" onClick={()=>setOpen(v=>!v)}><Menu size={20}/><span>Menu</span></button></nav>
  </div>
 </div>;
}
