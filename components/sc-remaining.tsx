"use client";
import {useEffect,useState} from 'react';
export default function Remaining({expires}:{expires:string|null}){
 const [now,setNow]=useState<number|null>(null);
 useEffect(()=>{
  if(!expires)return;
  const tick=()=>setNow(Date.now());
  tick();const timer=setInterval(tick,1000);
  return ()=>clearInterval(timer);
 },[expires]);
 if(!expires)return <p>Selamanya · Tanpa perpanjangan</p>;
 if(!now)return <p>Menghitung sisa durasi…</p>;
 const seconds=Math.max(0,Math.ceil((Date.parse(expires)-now)/1000));
 const clock=[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
 return <><strong style={{fontSize:'clamp(24px,4vw,44px)',fontVariantNumeric:'tabular-nums'}}>{Math.floor(seconds/86400)} hari {clock}</strong>
 {seconds<=604800&&<p role="alert">{seconds?'Masa aktif segera berakhir.':'Masa aktif sudah habis.'} <a href="#perpanjang"><b>Perpanjang sekarang</b></a></p>}</>;
}
