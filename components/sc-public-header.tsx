"use client";
import {TrialPromo} from "./sc-community";
import {useState} from 'react';
import {Menu,X,UserRound,LogOut} from 'lucide-react';
import {Brand,ThemeToggle,type User} from './sc-shared';
import {publicPages, type PublicPageKey} from '../lib/public-pages';
const links=[['sinyal','Sinyal'],['kalender','Kalender'],['prediksi','Prediksi News'],['kalkulator','Kalkulator'],['member','Member']] as const;
export default function PublicHeader({page='home',user=null,expired=false,onLogout}:{page?:'home'|'packages'|PublicPageKey;user?:User|null;expired?:boolean;onLogout?:()=>void}){
 const [open,setOpen]=useState(false);
 const active=!!user&&!expired;
 const href=(id:string)=>id==='member'?'/paket':active?'/portal/'+id:(publicPages.find(p=>p.key===id)?.path||'/');
 const brandHref=active?(user?.role==='admin'?'/admin':'/portal/beranda'):'/';
 return <>{!user&&!expired&&<TrialPromo/>}<header className="sc-public-header"><div className="wrap row"><Brand href={brandHref} indonesia/>{!expired&&<nav id="sc-public-menu" aria-label="Navigasi utama" className={open?'shown':''}>{links.map(([id,label])=><a key={id} href={href(id)} aria-current={((page==='packages'&&id==='member')||page===id)?'page':undefined} onClick={()=>setOpen(false)}>{label}</a>)}</nav>}<div className="row sc-nav-actions"><ThemeToggle/>{user?<button type="button" className="solid" onClick={onLogout}><LogOut size={17}/> Keluar</button>:<a className="solid" href="/masuk"><UserRound size={17}/> Masuk</a>}{!expired&&<button type="button" className="hamb" aria-label={open?'Tutup menu':'Menu'} aria-expanded={open} aria-controls="sc-public-menu" onClick={()=>setOpen(v=>!v)}>{open?<X/>:<Menu/>}</button>}</div></div></header></>;
}
