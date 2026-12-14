"use client";
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {LoaderCircle,ShieldAlert} from 'lucide-react';
import {reasonMessage} from '../lib/membership.mjs';
export const transitionEvent='sc-session-transition';
export function sessionTransition(reason:string|null){window.dispatchEvent(new CustomEvent(transitionEvent,{detail:reason}));}
export async function logoutAnimated(){
 sessionTransition('manual');
 try{const response=await fetch('/api/session',{method:'DELETE',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Sesi belum dapat diakhiri. Coba lagi.');await new Promise(resolve=>setTimeout(resolve,650));location.replace('/masuk?session=manual');}
 catch(error){sessionTransition(null);throw error;}
}
export default function SessionWatch(){
 const pathname=usePathname();const [reason,setReason]=useState<string|null>(null),transitioning=useRef(false);const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const fn=(event:Event)=>{const value=(event as CustomEvent<string|null>).detail;transitioning.current=!!value;setReason(value);};window.addEventListener(transitionEvent,fn);return()=>window.removeEventListener(transitionEvent,fn)},[]);
 useEffect(()=>{const el=dialog.current;if(!el)return;if(reason&&!el.open)el.showModal();else if(!reason&&el.open)el.close();},[reason]);
 useEffect(()=>{
  const packagePage=pathname==='/paket';if(!packagePage&&!(/^\/(portal|admin|chart)(\/|$)/.test(pathname||'')))return;
  let alive=true,busy=false,sawUser=false,redirectTimer:ReturnType<typeof setTimeout>|undefined;
  function leave(why:string){if(!alive||transitioning.current)return;transitioning.current=true;setReason(why);redirectTimer=setTimeout(()=>location.replace(why==='expired'?'/paket?reason=expired':'/masuk?session='+encodeURIComponent(why)),1100);}
  async function check(){if(busy||!alive||transitioning.current)return;busy=true;try{const response=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(7000)});if(response.ok){const data=await response.json();if(data.user)sawUser=true;if(data.reason==='expired'&&!packagePage)leave('expired');else if(!data.user&&(!packagePage||sawUser||data.reason))leave(data.reason||'ended');}}catch{/* Do not claim logout on a transient network error. */}finally{busy=false;}}
  const visible=()=>{if(document.visibilityState==='visible')void check();};void check();const timer=setInterval(check,5000);window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
  return()=>{alive=false;clearInterval(timer);if(redirectTimer)clearTimeout(redirectTimer);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);};
 },[pathname]);
 return <dialog ref={dialog} className="sc-session-transition" onCancel={e=>e.preventDefault()} aria-labelledby="sc-session-title"><div role="status"><div className="sc-session-symbol">{reason==='manual'?<LoaderCircle className="sc-login-spinner" size={36}/>:<ShieldAlert size={34}/>}</div><h2 id="sc-session-title">{reason==='expired'?'Masa aktif habis':reason==='manual'?'Sedang keluar…':'Sesi diakhiri'}</h2><p>{reason==='manual'?'Mengakhiri sesi dengan aman.':reasonMessage(reason||'ended')}</p><div className="sc-session-progress"><span/></div></div></dialog>;
}
