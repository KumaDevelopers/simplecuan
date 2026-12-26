"use client";
import {useState,useEffect,useMemo,useCallback} from "react";
import {defaultForexTargetProfile} from "../lib/golden-engine.mjs";
import {supportsGoldenMarket} from "../lib/golden-market-access.mjs";
import {goldHistoryBooks} from "../lib/gold-shared-history.mjs";
import {goldenWibDay} from "../lib/golden-daily.mjs";
import {buildMacroContext} from "../lib/fundamentals.mjs";
import type {Market} from "../lib/types";
import type {GoldenState,ForexTargetProfile} from "../lib/golden-types";

type Shared=GoldenState & {revision:number;context:ReturnType<typeof buildMacroContext>;forexTargetProfile:ForexTargetProfile};
function blank(market:Market):Shared{
 const source=market.category==="Crypto"?"Binance Spot":"biquote MT5";
 return {key:market.id+":"+source,market,source,loading:true,refreshing:false,report:null,replayReport:null,
   snapshot:null,frames:{},newsSchedule:[],observations:[],dollarObservations:[],error:"",storageError:"",
   updatedAt:0,signals:[],ledgerStartedAt:0,costKey:"",revision:0,context:buildMacroContext(null,Date.now()/1000,market),
   forexTargetProfile:defaultForexTargetProfile(market)};
}
function view(current:Shared,enabled:boolean,refresh:()=>void){
 const days=new Set(goldHistoryBooks(current).flatMap(b=>b.signals.map(s=>goldenWibDay(s.filledAt??s.resolvedAt??s.createdAt))).filter(Boolean));
 return {...current,enabled,refresh,supported:supportsGoldenMarket(current.market.id),archivedDays:days.size,archiveError:""};
}
export function emptyGoldenView(market:Market,_source:string,enabled:boolean,_profile:ForexTargetProfile){
 return view(blank(market),enabled,()=>{});
}
export function useGoldenSignals(market:Market,enabled:boolean){
 const [current,setCurrent]=useState(()=>blank(market));
 const [counter,bump]=useState(0);
 const refresh=useCallback(()=>bump(n=>n+1),[]);
 useEffect(()=>{
   const controller=new AbortController();
   let lastAdjusted:unknown;
   let timer:number,revision=0,busy=false,adjusted=false;
   setCurrent(blank(market));
   if(!enabled||!supportsGoldenMarket(market.id))return;
   async function read(){
     if(controller.signal.aborted||busy||document.hidden)return;
     busy=true;
     window.clearTimeout(timer);
     let delay=50000;
     try{
       const response=await fetch('/api/golden-shared?symbol='+market.id+'&revision='+revision+'&adjusted21='+(adjusted?'1':'0'),
         {cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(55000)])});
       if(response.status===202){delay=5000;setCurrent(old=>({...old,loading:false,error:"Menunggu hasil pemindaian server."}));return;}
       if(!response.ok)throw Error('Golden unavailable');
       const packet=await response.json();
       if(controller.signal.aborted||packet.revision<revision)return;
       if(packet.data){
         if(packet.data.market.id!==market.id||!packet.data.report||!packet.data.replayReport)throw Error('Invalid report');
         if(adjusted&&!packet.data.replayReport.adjusted21){
           packet.data.replayReport.adjusted21=lastAdjusted;
         }
         lastAdjusted=packet.data.replayReport.adjusted21;
         adjusted=Array.isArray(lastAdjusted);
         revision=packet.revision;
         setCurrent({...blank(market),...packet.data,revision,signals:packet.data.report.signals,loading:false,error:''});
       }
       setCurrent(old=>{
         const error=packet.failed?'Pembaruan tertunda. Menampilkan hasil server terakhir.':'';
         return old.error===error?old:{...old,error};
       });
     }catch{
       if(!controller.signal.aborted)setCurrent(old=>({...old,loading:false,error:old.revision?
         'Koneksi terputus. Menampilkan hasil server terakhir.':'Server Golden belum tersedia. Menunggu sinkronisasi.'}));
     }finally{
       busy=false;
       if(!controller.signal.aborted)timer=window.setTimeout(read,delay);
     }
   }
   const wake=()=>{if(!document.hidden)void read();};
   document.addEventListener('visibilitychange',wake);
   void read();
   return ()=>{controller.abort();window.clearTimeout(timer);document.removeEventListener('visibilitychange',wake);};
 },[market,enabled,counter]);
 return useMemo(()=>view(current.market.id===market.id?current:blank(market),enabled,refresh),[current,market,enabled,refresh]);
}
