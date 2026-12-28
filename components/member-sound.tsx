"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Volume2,VolumeX,Play,BellRing,Newspaper,Radio,Megaphone,Check,AudioLines} from 'lucide-react';
import './member-sound.css';

const channels={
 sentimen:{name:'Sentimen Market',notes:[415,622,831,740],icon:AudioLines},
 market:{name:'Prediksi Market',notes:[370,466,554],icon:Radio},
 hasil:{name:'Hasil sinyal',notes:[740,554,370],icon:BellRing},
 golden:{name:'Sinyal aktif',notes:[554,740,1109],icon:BellRing},
 prediksi:{name:'Prediksi News',notes:[494,622,988],icon:Radio},
 berita:{name:'Berita pasar',notes:[554,466],icon:Newspaper},
 update:{name:'Info Update',notes:[370,554],icon:Megaphone}
};
type Topic=keyof typeof channels;
type Prefs={volume:number;enabled:boolean};
type State='waiting'|'ready'|'unsupported';
const key='sc:audio:member:v1';
const initial={volume:70,enabled:true};
function read():Prefs{
 try{
  const p=JSON.parse(localStorage.getItem(key)||'null');
  if(Number.isFinite(p?.volume)&&typeof p.enabled==='boolean')return {volume:Math.min(100,Math.max(0,Math.round(p.volume))),enabled:p.enabled};
 }catch{}
 return initial;
}
const Sound=createContext<{prefs:Prefs;state:State;stored:boolean;update:(p:Prefs)=>void;play:(t:Topic,delay?:number)=>void}>({prefs:initial,state:'waiting',stored:true,update:()=>{},play:()=>{}});
export const useSound=()=>useContext(Sound);
export function SoundProvider({children}:{children:ReactNode}){
 const [prefs,setPrefs]=useState(initial),[state,setState]=useState<State>('waiting'),[stored,setStored]=useState(true);
 const current=useRef(initial),context=useRef<AudioContext|null>(null),master=useRef<GainNode|null>(null);
 const pending=useRef(new Map<Topic,number>());
 function apply(p:Prefs){
  current.current=p;setPrefs(p);
  if(!p.enabled||!p.volume)pending.current.clear();
  const gain=master.current;
  if(gain)gain.gain.value=p.enabled?p.volume/100:0;
 }
 function update(p:Prefs){
  apply(p);
  try{localStorage.setItem(key,JSON.stringify(p));setStored(true)}catch{setStored(false)}
  if(p.enabled&&p.volume)wake();
 }
 function tone(topic:Topic,delay=0){
  const ctx=context.current,bus=master.current;
  if(!ctx||!bus||ctx.state!=='running')return;
  const start=ctx.currentTime+.025+delay;
  channels[topic].notes.forEach((freq,i)=>{
   for(const partial of [1,2]){
   const osc=ctx.createOscillator(),gain=ctx.createGain(),t=start+i*(topic==="golden"?.095:.14);
   osc.frequency.value=freq*partial;gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(partial===1?.18:.035,t+.009);gain.gain.exponentialRampToValueAtTime(.0001,t+(partial===1?.46:.16));
   osc.connect(gain).connect(bus);
   osc.onended=()=>{osc.disconnect();gain.disconnect()};
   osc.start(t);osc.stop(t+.48);
   }
  });
 }
 function sync(ctx:AudioContext){
  if(ctx!==context.current)return;
  if(ctx.state!=='running'){setState('waiting');return}
  setState('ready');
  const queue=[...pending.current];pending.current.clear();
  if(!current.current.enabled||!current.current.volume)return;
  let delay=0;
  for(const [topic,time] of queue)if(Date.now()-time<5000){tone(topic,delay);delay+=.55}
 }
 function wake(){
  if(!current.current.enabled||!current.current.volume||document.hidden)return;
  try{
   let ctx=context.current;
   if(!ctx||ctx.state==='closed'){
    const AudioCtor=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!AudioCtor){setState('unsupported');return}
    const fresh=new AudioCtor();ctx=fresh;context.current=ctx;
    const gain=ctx.createGain();gain.gain.value=current.current.volume/100;gain.connect(ctx.destination);master.current=gain;
    ctx.onstatechange=()=>sync(fresh);
   }
   if(ctx.state==='running'){sync(ctx);return}
   const target=ctx;
   void ctx.resume().then(()=>sync(target)).catch(()=>{if(context.current===target)setState('waiting')});
  }catch{setState('waiting')}
 }
 function play(topic:Topic,delay=0){
  if(!current.current.enabled||!current.current.volume)return;
  try{
   if(context.current?.state==='running'){tone(topic,delay);return}
   pending.current.set(topic,Date.now());wake();
  }catch{setState('waiting')}
 }
 useEffect(()=>{
  apply(read());
  const events=['pointerdown','touchend','click','keydown','focus','pageshow'];
  const storage=(e:StorageEvent)=>{if(e.key===key||e.key===null){apply(read());wake()}};
  events.forEach(k=>window.addEventListener(k,wake,{capture:true,passive:true}));
  document.addEventListener('visibilitychange',wake);window.addEventListener('storage',storage);
  wake();
  return ()=>{
   events.forEach(k=>window.removeEventListener(k,wake,true));
   document.removeEventListener('visibilitychange',wake);window.removeEventListener('storage',storage);
   const ctx=context.current;context.current=null;master.current=null;pending.current.clear();
   if(ctx){ctx.onstatechange=null;void ctx.close().catch(()=>{})}
  };
 },[]);
 return <Sound.Provider value={{prefs,state,stored,update,play}}>{children}</Sound.Provider>;
}
export function SoundSettings(){
 const {prefs,state,stored,update,play}=useSound();
 const [sample,setSample]=useState<Topic|null>(null);
 const on=prefs.enabled&&prefs.volume>0;
 const status=!on?'Senyap':state==='ready'?'Audio siap':state==='unsupported'?'Audio tidak didukung':'Ketuk untuk mengaktifkan';
 useEffect(()=>{if(!sample)return;const id=setTimeout(()=>setSample(null),1100);return()=>clearTimeout(id)},[sample]);
 return <section className="sc-sound" aria-labelledby="sound-title">
  <div className="sc-portal-title"><div><p>PREFERENSI MEMBER</p><h1 id="sound-title">Suara notifikasi</h1></div></div>
  <div className="snd-box">
   <div className="snd-head">
    <div className="snd-mark">{on?<Volume2/>:<VolumeX/>}</div>
    <div><b>Suara notifikasi</b><small role="status">{status}</small></div>
    <button className="snd-switch" type="button" role="switch" aria-label="Suara notifikasi" aria-checked={on} onClick={()=>update({...prefs,enabled:!on,volume:prefs.volume||70})}><span/></button>
   </div>
   <div className="snd-level">
    <div><label htmlFor="snd-volume">Volume</label><output htmlFor="snd-volume">{on?prefs.volume:0}%</output></div>
    <input id="snd-volume" type="range" min="0" max="100" step="1" value={on?prefs.volume:0} aria-valuetext={(on?prefs.volume:0)+' persen'} onChange={e=>update({enabled:true,volume:e.target.valueAsNumber})}/>
    <div><small>Senyap</small><small>Maksimal</small></div>
   </div>
   <div className="snd-preview">
    <b>Pratinjau nada</b>
    <div className="snd-grid">{(Object.keys(channels) as Topic[]).map(id=>{
     const {icon:Icon,name}=channels[id];
     const playing=sample===id&&state==='ready'&&on;
     return <button type="button" key={id} disabled={!on||state==='unsupported'} aria-label={'Tes suara '+name} data-playing={playing} onClick={()=>{play(id);setSample(id)}}>
      <Icon size={19}/><span>{name}</span>{playing?<AudioLines size={17}/>:<Play size={16}/>}
     </button>
    })}</div>
   </div>
   <div className="snd-foot"><Check size={16}/>{stored?'Tersimpan otomatis di browser ini.':'Penyimpanan diblokir. Pengaturan berlaku selama halaman ini terbuka.'}</div>
  </div>
  <p className="snd-help">Ketuk salah satu nada untuk menguji suara. Biarkan tab terbuka dan terlihat agar notifikasi dapat berbunyi. Jika tidak terdengar, periksa volume perangkat dan izin suara situs.</p>
 </section>
}
