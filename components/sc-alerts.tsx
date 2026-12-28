"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {SentimentContext,useSentimentFeed} from "./sentiment-feed";
import {Gauge,BellRing,Radio,Newspaper,Megaphone,X} from "lucide-react";
import {SoundProvider,useSound} from './member-sound';
import {updates} from "./sc-updates";
import {reconcile} from "../lib/workspace-alerts.mjs";
import "./sc-alerts.css";

const types={
 sentimen:{label:"Sentimen Market berubah",Icon:Gauge},
 prediksi:{label:"Prediksi News sudah tayang",Icon:Radio},
 market:{label:"Prediksi Market",Icon:Radio},
 hasil:{label:"Hasil Signal Market",Icon:BellRing},
 golden:{label:"Sinyal aktif" ,Icon:BellRing},
 berita:{label:"Berita pasar",Icon:Newspaper},
 update:{label:"Info Update",Icon:Megaphone}
};
type Topic=keyof typeof types;
type Item={id:string;title:string};
type Notice={topic:Topic;href:string;title:string;key:number};
const Counts=createContext<Record<string,number>>({});
export function Unread({category}:{category:string}){
 const all=useContext(Counts);const count=(all[category]||0)+(category==="golden"?all.hasil||0:0);
 return count?<span className="sc-unread" aria-label={count+" belum dibaca"}>{count}</span>:null;
}
function Toast({item,close}:{item:Notice;close:()=>void}){
 const {Icon,label}=types[item.topic];
 useEffect(()=>{const timer=setTimeout(close,5000);return()=>clearTimeout(timer)},[item.key]);
 return <div className={"sc-toast sc-toast-"+item.topic}><a href={item.href}><span><Icon size={21}/></span><div><strong>{label}</strong><p>{item.title}</p></div></a><button type="button" onClick={close} aria-label="Tutup notifikasi"><X size={18}/></button></div>
}
export default function Alerts({children}:{children:ReactNode}){
 return <SoundProvider><AlertFeed>{children}</AlertFeed></SoundProvider>;
}
function AlertFeed({children}:{children:ReactNode}){
 const {play}=useSound();
 const path=usePathname();
 const [counts,setCounts]=useState<Record<string,number>>({});
 const [notices,setNotices]=useState<Notice[]>([]);
 const seq=useRef(0);
 const accountRef=useRef("");
 const [account,setAccount]=useState("");
 const feed=useSentimentFeed(path,account,(title,n)=>{
  const key="sc:notify:1:"+account+":sentimen";
  let before=0;
  try{before=JSON.parse(localStorage.getItem(key)||"{}").unread?.length||0}catch{}
  const count=path==="/portal/sentimen"?0:before+n;
  try{localStorage.setItem(key,JSON.stringify({unread:Array(count).fill(1)}))}catch{}
  setCounts(old=>({...old,sentimen:count}));
  play('sentimen');
  const notice:Notice={topic:"sentimen",title:title+(n>1?" · +"+(n-1)+" lainnya":""),href:"/portal/sentimen",key:++seq.current};
  setNotices(old=>[notice,...old].slice(0,6));
 });
 const memoryRef=useRef<Record<string,string>>({});
 useEffect(()=>{
  let stop=false,busy=false,timer:ReturnType<typeof setTimeout>,lastUser=accountRef.current;
  const memory=memoryRef.current;
  function read(key:string){try{return JSON.parse(localStorage.getItem(key)??memory[key]??"null")}catch{return JSON.parse(memory[key]??"null")}}
  function write(key:string,value:unknown){memory[key]=JSON.stringify(value);try{localStorage.setItem(key,memory[key])}catch{}}
  const currentPath=path?.replace(/\/+$/,"");
  const keyFor=(topic:Topic)=>"sc:notify:1:"+lastUser+(topic==="golden"?":v2":"")+":"+topic;
  const isOpen=(topic:Topic)=>currentPath==="/portal/"+(topic==="hasil"?"golden":topic);
  if(lastUser)for(const topic of Object.keys(types) as Topic[]){
   if(!isOpen(topic))continue;
   const key=keyFor(topic),previous=read(key);
   if(previous?.unread?.length)write(key,{...previous,unread:[]});
   setCounts(old=>({...old,[topic]:0}));
  }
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
    if(lastUser!==account){setNotices([]);setCounts({});lastUser=account;accountRef.current=account;setAccount(account)}
    const result:Record<string,number>={},batch:Notice[]=[];
    if(data.username){
     data.update=updates;
     const sentimentKey=keyFor('sentimen');
     if(isOpen('sentimen')&&read(sentimentKey)?.unread?.length)write(sentimentKey,{unread:[]});
     result.sentimen=read(sentimentKey)?.unread?.length||0;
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
     const key=keyFor(topic);
     const href=data.username?"/portal/"+(topic==="hasil"?"golden":topic):"/prediksi-news";
     const opened=currentPath===href;
     const previous=read(key);
     const {state,fresh}=reconcile(previous,items,opened,topic==="golden");
     if(JSON.stringify(previous)!==JSON.stringify(state))write(key,state);
     result[topic]=state.unread.length;
     if(!fresh.length||(!data.username&&topic!=="prediksi"))continue;
     const title=items.find(i=>i.id===fresh[0])?.title??types[topic].label;
     play(topic,batch.length*.52);
     batch.push({topic,href,title:title+(fresh.length>1?" · +"+(fresh.length-1)+" lainnya":""),key:++seq.current});
    }
    setCounts(old=>({...old,...result}));
    if(batch.length)setNotices(old=>[...batch,...old].slice(0,6));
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
 return <Counts.Provider value={counts}><SentimentContext.Provider value={feed}>{children}</SentimentContext.Provider><div className="sc-toast-stack" aria-live="polite">{notices.map(item=><Toast key={item.key} item={item} close={()=>setNotices(old=>old.filter(n=>n.key!==item.key))}/>)}</div></Counts.Provider>
}
