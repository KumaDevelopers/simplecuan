"use client";
import {createContext,useEffect,useState,useRef} from 'react';
import {changes,symbols,type sentiment} from '../lib/sentiment.mjs';
export type Reading=NonNullable<ReturnType<typeof sentiment>>;
export type Snapshot={symbol:string;at:number;source:string;rows:(Reading|null)[]};
type Feed={symbol:string;select:(s:string)=>void;data:Snapshot|null;refresh:()=>void;busy:boolean;error:boolean};
export const SentimentContext=createContext<Feed|null>(null);
export function useSentimentFeed(path:string|null,account:string,notify:(title:string,count:number)=>void){
 const [symbol,select]=useState('XAUUSD'),[data,setData]=useState<Snapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[nonce,bump]=useState(0);
 const [owner,setOwner]=useState('');
 const callback=useRef(notify);callback.current=notify;
 const enabled=!!path?.startsWith('/portal/')&&account.startsWith('user:');
 useEffect(()=>{
  if(!enabled)return;
  let saved='';
  try{saved=localStorage.getItem('sc:watch:'+account)||''}catch{}
  select(symbols.includes(saved)?saved:'XAUUSD');setOwner(account);
 },[account,enabled]);
 const active=path==='/portal/sentimen';
 useEffect(()=>{
  if(!enabled||owner!==account)return;
  let stop=false,timer:ReturnType<typeof setTimeout>,loading=false;
  const controller=new AbortController();
  const key='sc:sentiment:ratings:'+account;
  try{localStorage.setItem('sc:watch:'+account,symbol)}catch{}
  async function tick(){
   if(document.hidden||stop||loading)return;
   clearTimeout(timer);loading=true;setBusy(true);
   try{
    const response=await fetch('/api/sentiment?symbol='+encodeURIComponent(symbol),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(22000)])});
    if(!response.ok)throw Error();
    const snap:Snapshot=await response.json();
    if(stop||document.hidden||snap.symbol!==symbol)return;
    setData(snap);setError(!snap.rows.some(Boolean));
    try{
     const prev=JSON.parse(localStorage.getItem(key)||'{}');
     const {state,items}=changes(prev,snap.rows,symbol);
     localStorage.setItem(key,JSON.stringify(state));
     if(items.length)callback.current(items[0].title,items.length);
    }catch{}
   }catch{if(!stop){setError(true);setData(null)}}
   finally{loading=false;if(!stop){setBusy(false);timer=setTimeout(tick,active?30000:60000)}}
  }
  function resume(){if(!document.hidden)void tick()}
  document.addEventListener('visibilitychange',resume);window.addEventListener('online',resume);
  void tick();
  return()=>{stop=true;controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume)};
 },[enabled,owner,account,active,symbol,nonce]);
 return {symbol,select:(s:string)=>{if(s!==symbol){setData(null);setError(false);select(s)}},busy,error,data:data?.symbol===symbol?data:null,refresh:()=>bump(n=>n+1)};
}
