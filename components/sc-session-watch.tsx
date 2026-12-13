"use client";
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
export default function SessionWatch(){
 const pathname=usePathname();
 useEffect(()=>{
  if(!(/^\/(portal|admin|chart)(\/|$)/.test(pathname || ""))) return;
  let alive=true,busy=false;
  async function check(){
   if(busy||!alive)return;busy=true;
   try{const response=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(response.ok){const data=await response.json();if(alive&&!data.user) location.replace('/masuk?session=ended');}
   }catch{}finally{busy=false;}
  }
  const onVisible=()=>{if(document.visibilityState==='visible')void check();};
  void check();const timer=setInterval(check,15000);window.addEventListener('focus',onVisible);document.addEventListener('visibilitychange',onVisible);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',onVisible);document.removeEventListener('visibilitychange',onVisible);};
 },[pathname]);
 return null;
}
