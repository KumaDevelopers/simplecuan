"use client";
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {reasonMessage} from '../lib/membership.mjs';
export const transitionEvent='sc-session-transition';
export function sessionTransition(reason:string|null){window.dispatchEvent(new CustomEvent(transitionEvent,{detail:reason}));}
export async function logoutAnimated(){
 sessionTransition('manual');
 try{const response=await fetch('/api/session',{method:'DELETE',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Sesi belum dapat diakhiri. Coba lagi.');await new Promise(resolve=>setTimeout(resolve,650));location.replace('/masuk?session=manual');}
 catch(error){sessionTransition(null);throw error;}
}
export default function SessionWatch(){
 const [warning,setWarning]=useState('');
 const pathname=usePathname();const [reason,setReason]=useState<string|null>(null),transitioning=useRef(false);const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const fn=(event:Event)=>{const value=(event as CustomEvent<string|null>).detail;transitioning.current=!!value;setReason(value);};window.addEventListener(transitionEvent,fn);return()=>window.removeEventListener(transitionEvent,fn)},[]);
 useEffect(()=>{const el=dialog.current;if(!el)return;if(reason&&!el.open)el.showModal();else if(!reason&&el.open)el.close();},[reason]);
 useEffect(()=>{
  const packagePage=pathname==='/paket'||pathname==='/paket/gratis'||pathname==='/checkout';
  const protectedPage=/^\/(portal|admin|chart)(\/|$)/.test(pathname||'');
  if(pathname==='/masuk')return;
  let alive=true,busy=false,sawUser=false,redirectTimer:ReturnType<typeof setTimeout>|undefined;
  function leave(why:string){if(!alive||transitioning.current)return;transitioning.current=true;setReason(why);redirectTimer=setTimeout(()=>location.replace(why==='expired'?'/paket?reason=expired':'/masuk?session='+encodeURIComponent(why)),1100);}
  async function check(){if(busy||!alive||transitioning.current)return;busy=true;try{const response=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(7000)});if(response.ok){const data=await response.json();if(data.user)sawUser=true;
 const ms=Date.parse(data.expiresAt)-Date.now();
 setWarning(data.user?.role==='member'&&ms>0&&ms<=604800000?String(Math.ceil(ms/86400000)):'');if(data.reason==='device_limit')leave('device_limit');else if(data.reason==='expired'&&!packagePage&&protectedPage)leave('expired');else if(!data.user&&(protectedPage||sawUser||packagePage&&data.reason))leave(data.reason||'ended');}}catch{/* Do not claim logout on a transient network error. */}finally{busy=false;}}
  const visible=()=>{if(document.visibilityState==='visible')void check();};void check();const timer=setInterval(()=>{if(!document.hidden&&(protectedPage||packagePage||sawUser))void check();},15000);window.addEventListener('pageshow',visible);window.addEventListener('online',visible);window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('pageshow',visible);window.removeEventListener('online',visible);if(redirectTimer)clearTimeout(redirectTimer);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);};
 },[pathname]);
 return <>{warning&&!reason&&/^\/(portal|chart)(\/|$)/.test(pathname||"")&&<a className="sc-exp-warning" href="/paket" role="status">Sisa durasi {warning} hari · Perpanjang</a>}<dialog ref={dialog} className="sc-session-transition" onCancel={e=>e.preventDefault()} aria-labelledby="sc-session-title"><div role="status"><div className="sc-session-symbol"><img src="/simplecuan.svg" width="34" height="49" alt="SimpleCuan"/></div><h2 id="sc-session-title">{reason==='expired'?'Masa aktif habis':reason==='manual'?'Sedang keluar…':'Sesi diakhiri'}</h2><p>{reason==='manual'?'Mengakhiri sesi dengan aman.':reasonMessage(reason||'ended')}</p></div></dialog></>;
}
