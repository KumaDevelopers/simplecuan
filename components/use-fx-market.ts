"use client";
import {useEffect,useState} from 'react';
import {fxSnapshot} from '../lib/fx-market.mjs';
const end=Date.parse('2026-12-23T00:00:00+07:00')/1000;
export function useFxMarket(at?:number,cutoff?:string){
 const [snapshot,save]=useState<ReturnType<typeof fxSnapshot>>();
 const [failed,flag]=useState(false);
 const enabled=!!at&&at>=end-7200&&(!cutoff||cutoff<='2026-12-22');
 const bucket=enabled?Math.floor(Math.min(at!,end)/3600):0;
 useEffect(()=>{
  if(!bucket)return;
  const c=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  async function load(){
   let retry=false;
   try{
    const r=await fetch('/api/market?fx22=1',{cache:'no-store',signal:c.signal});
    if(!r.ok)throw Error();
    const next=fxSnapshot(await r.json());
    if(c.signal.aborted)return;
    save(prev=>prev&&prev.end>next.end?prev:next);flag(false);
    retry=next.partial;
   }catch{if(!c.signal.aborted){flag(true);retry=true}}
   if(retry&&!c.signal.aborted)timer=setTimeout(load,300000);
  }
  void load();
  return ()=>{c.abort();clearTimeout(timer)};
 },[bucket]);
 return {snapshot:enabled?snapshot:undefined,failed:enabled&&failed,enabled};
}
