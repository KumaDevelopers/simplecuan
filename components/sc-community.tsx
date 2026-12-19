"use client";
import {useEffect,useRef} from 'react';
import {ArrowUpRight,ArrowRight,Gift,Instagram,Send,X,Check} from 'lucide-react';
import {wibDay} from '../lib/wib-calendar.mjs';

export function Community(){
 return <div className="sc-community">
  <div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Join Komunitas</h1></div></div>
  <div className="club-grid"><div className="sc-club">
   <span className="club-icon"><Send size={28}/></span>
   <h2>SimpleCuan Telegram</h2>
   <p>Gabung ke SimpleCuan Chat untuk ngobrol soal pasar dan berbagi analisis dengan member lain.</p>
   <a href="https://t.me/simplecuanchat" target="_blank" rel="noopener noreferrer">Gabung di Telegram <ArrowUpRight size={18}/></a>
  </div>
  <div className="sc-club club-ig">
   <span className="club-icon"><Instagram size={28}/></span>
   <h2>SimpleCuan Instagram</h2>
   <p>Ikuti @simplecuan.id untuk melihat rangkuman pasar, tips membaca chart, dan kabar terbaru SimpleCuan.</p>
   <a href="https://www.instagram.com/simplecuan.id" target="_blank" rel="noopener noreferrer">Ikuti di Instagram <ArrowUpRight size={18}/></a>
  </div></div>
 </div>;
}
export function TrialPromo(){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const dialog=ref.current;
  if(!dialog||location.pathname.startsWith('/paket/gratis'))return;
  const show=()=>{
   if(document.hidden||!dialog.isConnected||dialog.open)return;
   const key='simplecuan.trial.wib',today=String(wibDay(Date.now()));
   try{
    if(localStorage.getItem(key)===today)return;
    localStorage.setItem(key,today);
    dialog.showModal();
   }catch{return}
  };
  const timer=setTimeout(show,1800);
  document.addEventListener('visibilitychange',show);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',show)};
 },[]);
 return <dialog className="sc-trial" ref={ref} aria-labelledby="trial-title" onClick={e=>{if(e.target===ref.current)ref.current?.close()}}>
  <div className="sc-club">
   <button type="button" className="club-close" aria-label="Tutup promo" onClick={()=>ref.current?.close()}><X size={20}/></button>
   <span className="club-icon"><Gift size={28}/></span>
   <div className="club-name">SimpleCuan Member</div>
   <h2 id="trial-title">Akses penuh<br/><em>gratis 1 minggu</em></h2>
   <p>Undang teman lewat Telegram untuk mendapatkan kode akses 7 hari.</p>
   <div className="club-perks">{['Signal Market','Prediksi News','Chart & indikator'].map(x=><span key={x}><Check size={15}/>{x}</span>)}</div>
   <a href="https://simplecuanid.com/paket/gratis">Lihat cara klaim gratis <ArrowRight size={18}/></a>
  </div>
 </dialog>
}
