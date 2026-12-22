"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {BellRing,Radio,Newspaper,Megaphone,X} from "lucide-react";
import {updates} from "./sc-updates";
import {reconcile} from "../lib/workspace-alerts.mjs";
import "./sc-alerts.css";

const types={
 prediksi:{label:"Prediksi News sudah tayang",Icon:Radio,notes:[660,880,1320]},
 golden:{label:"Signal Market",Icon:BellRing,notes:[784,1175]},
 berita:{label:"Berita pasar",Icon:Newspaper,notes:[587,494]},
 update:{label:"Info Update",Icon:Megaphone,notes:[523,659,784]}
};
type Topic=keyof typeof types;
type Item={id:string;title:string};
type Notice={topic:Topic;href:string;title:string;key:number};
const Counts=createContext<Record<string,number>>({});
export function Unread({category}:{category:string}){
 const count=useContext(Counts)[category];
 return count?<span className="sc-unread" aria-label={count+" belum dibaca"}>{count}</span>:null;
}
function Toast({item,close}:{item:Notice;close:()=>void}){
 const {Icon,label}=types[item.topic];
 useEffect(()=>{const timer=setTimeout(close,5000);return()=>clearTimeout(timer)},[item.key]);
 return <div className={"sc-toast sc-toast-"+item.topic}><a href={item.href}><span><Icon size={21}/></span><div><strong>{label}</strong><p>{item.title}</p></div></a><button type="button" onClick={close} aria-label="Tutup notifikasi"><X size={18}/></button></div>
}
export default function Alerts({children}:{children:ReactNode}){
 const path=usePathname();
 const [ready,setReady]=useState(false);
 const [counts,setCounts]=useState<Record<string,number>>({});
 const [notices,setNotices]=useState<Notice[]>([]);
 const audio=useRef<AudioContext|null>(null),seq=useRef(0);
 const pending=useRef(new Map<Topic,number>());
  function play(topic:Topic,offset:number){
   const ctx=audio.current;if(!ctx||ctx.state!=="running"){
     pending.current.set(topic,Date.now());return;
   }
   types[topic].notes.forEach((freq,i)=>{
    const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+offset+i*.115;
    o.frequency.value=freq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+.24);
    o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.26);
   });
  }
 useEffect(()=>{
  let disposed=false;
  async function unlock(e:Event){
   const test=e.type==="sc-sound";
   try{
    const ctx=audio.current??=new AudioContext();
    if(ctx.state!=="running")await ctx.resume();
    if(disposed||ctx.state!=="running")return;
    let offset=0;
    if(test){play((e as CustomEvent<Topic>).detail,0);offset=.6}
    for(const [topic,t] of pending.current)if(Date.now()-t<30000){play(topic,offset);offset+=.55}
    pending.current.clear();
    setReady(true);window.dispatchEvent(new Event("sc-audio-ready"));
   }catch{window.dispatchEvent(new Event("sc-audio-failed"))}
  }
  const events=["click","touchend","keydown","sc-sound"];
  events.forEach(k=>window.addEventListener(k,unlock));
  return()=>{disposed=true;events.forEach(k=>window.removeEventListener(k,unlock));void audio.current?.close?.();audio.current=null}
 },[]);
 useEffect(()=>{
  let stop=false,busy=false,timer:ReturnType<typeof setTimeout>,lastUser="";
  const memory:Record<string,string>={};
  function read(key:string){try{return JSON.parse(localStorage.getItem(key)??memory[key]??"null")}catch{return JSON.parse(memory[key]??"null")}}
  function write(key:string,value:unknown){memory[key]=JSON.stringify(value);try{localStorage.setItem(key,memory[key])}catch{}}
  async function load(){
   if(stop||busy||document.hidden)return;
   busy=true;clearTimeout(timer);
   let wait=30000;
   try{
    const response=await fetch("/api/notifications",{cache:"no-store",signal:AbortSignal.timeout(10000)});
    if(!response.ok)return;
    const data=await response.json();
    if(stop||document.hidden)return;
    wait=Math.max(1000,Math.min(30000,Number(data.next||30)*1000+150));
    const account=data.username?"user:"+data.username:"public";
    if(lastUser!==account){setNotices([]);setCounts({});lastUser=account}
    const result:Record<string,number>={},batch:Notice[]=[];
    if(data.username){
     data.update=updates;
     // The archive route already serializes refreshes across users with a DB lease.
     const stamp="sc:news:checked";
     if(Date.now()-Number(read(stamp)??0)>600000){
      write(stamp,Date.now());
      void fetch("/api/kabar",{cache:"no-store",signal:AbortSignal.timeout(12000)})
       .then(r=>{if(!r.ok)write(stamp,Date.now()-480000)}).catch(()=>write(stamp,Date.now()-480000));
     }
    }
    for(const topic of Object.keys(types) as Topic[]){
     const items:Item[]=data[topic];if(!Array.isArray(items))continue;
     const key="sc:notify:1:"+account+":"+topic;
     const href=data.username?"/portal/"+topic:"/prediksi-news";
     const opened=path===href;
     const previous=read(key);
     const {state,fresh}=reconcile(previous,items,opened,topic==="update");
     if(JSON.stringify(previous)!==JSON.stringify(state))write(key,state);
     result[topic]=state.unread.length;
     if(!fresh.length||(data.role==="admin"&&topic!=="prediksi")||(!data.username&&topic!=="prediksi"))continue;
     const title=items.find(i=>i.id===fresh[0])?.title??types[topic].label;
     play(topic,batch.length*.52);
     batch.push({topic,href,title:title+(fresh.length>1?" · +"+(fresh.length-1)+" lainnya":""),key:++seq.current});
    }
    setCounts(old=>({...old,...result}));
    if(batch.length)setNotices(old=>[...batch,...old].slice(0,4));
   }catch{/* Keep existing badges on transient errors. */}
   finally{busy=false;if(!stop)timer=setTimeout(load,wait)}
  }
  function sync(e:StorageEvent){
   if(!e.key?.startsWith("sc:notify:1:"+lastUser+":"))return;
   const topic=e.key.split(":").at(-1)!;
   setCounts(old=>({...old,[topic]:read(e.key!)?.unread?.length??0}));
  }
  const resume=()=>{if(!document.hidden)void load()};
  window.addEventListener("storage",sync);document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);
  void load();
  return()=>{stop=true;clearTimeout(timer);window.removeEventListener("storage",sync);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume)};
 },[path]);
 return <Counts.Provider value={counts}>{children}<div className="sc-toast-stack" aria-live="polite">{notices.length>0&&!ready&&<button className="sc-enable" onClick={()=>setNotices(old=>[...old])}>Ketuk untuk mengaktifkan suara</button>}{notices.map(item=><Toast key={item.key} item={item} close={()=>setNotices(old=>old.filter(n=>n.key!==item.key))}/>)}</div></Counts.Provider>
}
