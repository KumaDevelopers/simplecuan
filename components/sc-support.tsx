"use client";
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Headset, ImagePlus, MessageCircle, Send, X, RefreshCw } from 'lucide-react';
import { siteRequest, type User } from './sc-shared';
import '../app/support.css';

type Message = {id:string;sender:'admin'|'member';body:string;has_image:boolean;created_at:string};
type Thread = {username:string;preview:string;sender:'admin'|'member';created_at:string;has_image:boolean;unread:number};
type Feed = {messages:Message[];more:boolean};
const time = (value:string)=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const endpoint='/api/support';
const whatsApp=(username:string)=>'https://wa.me/6281221922139?text='+encodeURIComponent(`Halo Admin SimpleCuan, saya membutuhkan bantuan.\nUsername: ${username}\n\nKendala: `);
const merge=(old:Message[],incoming:Message[])=>{const map=new Map(old.map(m=>[m.id,m]));for(const m of incoming)map.set(m.id,m);return [...map.values()].sort((a,b)=>a.id.length-b.id.length||a.id.localeCompare(b.id));};

// Re-encode to JPEG on the device: bounded dimensions and upload size, no original metadata.
async function compressImage(file:File){
 if(file.size>2*1024*1024)throw Error('Ukuran gambar maksimal 2 MB. Pilih gambar yang lebih kecil.');
 if(!/^image\/(jpeg|png|webp|gif|bmp|avif)$/i.test(file.type))throw Error('Pilih JPG, PNG, WebP, GIF, BMP, atau AVIF.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>24_000_000)throw Error('Resolusi gambar terlalu besar.');
  const canvas=document.createElement('canvas');
  for(const edge of [1600,1200,900,640]){
   const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Browser tidak mendukung kompresi gambar.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.65,.45]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(data.startsWith('data:image/jpeg;base64,')&&data.split(',')[1].length*3/4-(data.endsWith('==')?2:data.endsWith('=')?1:0)<=2*1024*1024)return data;
   }
  }
  throw Error('Gambar terlalu besar setelah dikompres.');
 }finally{URL.revokeObjectURL(url);}
}

function Conversation({user,username,onBack,onRead}:{user:User;username:string;onBack?:()=>void;onRead?:()=>void}){
 const admin=user.role==='admin';
 const [messages,setMessages]=useState<Message[]>([]),[more,setMore]=useState(false),[loading,setLoading]=useState(true);
 const [draft,setDraft]=useState(''),[image,setImage]=useState(''),[preparing,setPreparing]=useState(false),[sending,setSending]=useState(false),[olderBusy,setOlderBusy]=useState(false);
 const [error,setError]=useState(''),[connection,setConnection]=useState('Menghubungkan…');
 const list=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),textarea=useRef<HTMLTextAreaElement>(null);
 const last=useRef(''),first=useRef(''),read=useRef(''),scrollMode=useRef<'bottom'|'preserve'|'none'>('bottom'),previousHeight=useRef(0),mounted=useRef(false),busyRef=useRef(false);
 const url=endpoint+(admin?'?username='+encodeURIComponent(username):'?thread=1');
 function append(items:Message[],prepend=false){
  if(!items.length)return;
  if(prepend){scrollMode.current='preserve';previousHeight.current=list.current?.scrollHeight||0;first.current=items[0].id;}
  else{const el=list.current;if(!el||el.scrollHeight-el.scrollTop-el.clientHeight<140)scrollMode.current='bottom';if(!first.current)first.current=items[0].id;}
  const next=items[items.length-1].id;
  if(!last.current||next.length>last.current.length||(next.length===last.current.length&&next>last.current))last.current=next;
  setMessages(old=>merge(old,items));
 }
 useEffect(()=>{
  mounted.current=true;let active=true;let timer:ReturnType<typeof setTimeout>;let running=false;
  async function refresh(){
   if(!active||running)return;clearTimeout(timer);if(document.hidden){timer=setTimeout(refresh,12000);return;}
   running=true;let delay=10000;
   try{
    const initial=!last.current;
    const feed=await siteRequest<Feed>(url+(initial?'':'&after='+last.current));if(!active)return;
    if(initial){setMore(feed.more);scrollMode.current='bottom';}
    append(feed.messages);if(!initial&&feed.more)delay=200;
    setLoading(false);setConnection('Terhubung');
    if(!document.hidden&&last.current&&read.current!==last.current){const id=last.current;await siteRequest(endpoint,{action:'read',username,id});if(!active)return;read.current=id;onRead?.();}
   }catch{if(active){setLoading(false);setConnection('Mencoba menyambungkan kembali…');delay=20000;}}
   finally{running=false;if(active)timer=setTimeout(refresh,delay);}
  }
  function visible(){if(!document.hidden)void refresh();}
  void refresh();document.addEventListener('visibilitychange',visible);
  return()=>{active=false;mounted.current=false;clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
 // Conversation is keyed by username; the callbacks do not change its identity.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[url]);
 useEffect(()=>{const el=list.current;if(!el)return;if(scrollMode.current==='bottom')el.scrollTop=el.scrollHeight;else if(scrollMode.current==='preserve')el.scrollTop+=el.scrollHeight-previousHeight.current;scrollMode.current='none';},[messages]);
 async function older(){if(!first.current||olderBusy)return;setOlderBusy(true);setError('');try{const feed=await siteRequest<Feed>(url+'&before='+first.current);if(mounted.current){append(feed.messages,true);setMore(feed.more);}}catch(e){if(mounted.current)setError((e as Error).message);}finally{if(mounted.current)setOlderBusy(false);}}
 async function attach(selected:File){if(preparing||sending)return;setPreparing(true);setError('');try{const data=await compressImage(selected);if(mounted.current)setImage(data);}catch(e){if(mounted.current)setError((e as Error).message);}finally{if(mounted.current)setPreparing(false);}}
 function paste(e:ClipboardEvent<HTMLTextAreaElement>){const picture=Array.from(e.clipboardData.items).find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile();if(picture){if(!e.clipboardData.getData('text/plain'))e.preventDefault();void attach(picture);}}
 async function send(event?:FormEvent){event?.preventDefault();if(busyRef.current||preparing||(!draft.trim()&&!image))return;busyRef.current=true;setSending(true);setError('');
  try{const data=await siteRequest<{message:Message}>(endpoint,{action:'send',username,body:draft,image:image?image.split(',')[1]:null});if(!mounted.current)return;
   // Do not skip unseen messages between polls: keep last.current at the read cursor.
   scrollMode.current='bottom';setMessages(old=>merge(old,[data.message]));setDraft('');setImage('');textarea.current?.focus();onRead?.();
  }catch(e){if(mounted.current)setError((e as Error).message);}finally{busyRef.current=false;if(mounted.current)setSending(false);}
 }
 return <div className="sc-chat panel">
  <div className="sc-chat-head">
   {onBack&&<button type="button" className={admin?"sc-chat-icon sc-chat-back":"sc-chat-icon"} aria-label={admin?"Kembali ke percakapan":"Kembali ke pilihan support"} title={admin?"Kembali ke percakapan":"Kembali ke pilihan support"} onClick={onBack}><ArrowLeft size={20}/></button>}
   <div className="sc-chat-avatar">{admin?username.slice(0,1).toUpperCase():<MessageCircle size={22}/>}</div>
   <div className="sc-chat-heading"><b>{admin?username:'Admin SimpleCuan'}</b><small>{connection} · WIB</small></div>
   {!admin&&<a className="outline sc-chat-wa" href={whatsApp(username)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> WhatsApp</a>}
  </div>
  <div className="sc-chat-messages" ref={list} role="log" aria-label="Riwayat percakapan" aria-live="polite">
   {more&&<button className="sc-chat-older" disabled={olderBusy} onClick={()=>void older()}>{olderBusy?'Memuat…':'Muat pesan sebelumnya'}</button>}
   {!messages.length&&<div className="sc-chat-empty"><MessageCircle size={30}/><b>{loading?'Memuat percakapan…':'Mulai percakapan'}</b><small>{loading?'':'Tulis pesan atau kirim screenshot kendala.'}</small></div>}
   {messages.map(m=><div key={m.id} className={'sc-chat-message'+(m.sender===user.role?' mine':'')}>
    <div className="sc-chat-bubble"><small className="sc-chat-sender">{m.sender===user.role?'Anda':m.sender==='admin'?'Admin':username}</small>
     {m.has_image&&<a className="sc-chat-image" href={endpoint+'/image?id='+m.id} target="_blank" rel="noopener noreferrer"><img src={endpoint+'/image?id='+m.id} loading="lazy" alt="Lampiran percakapan"/></a>}
     {m.body&&<p>{m.body}</p>}<small className="sc-chat-time">{time(m.created_at)}</small>
    </div>
   </div>)}
  </div>
  <form className="sc-chat-compose" onSubmit={send}>
   {error&&<p className="sc-error" role="alert">{error}</p>}
   {image&&<div className="sc-chat-preview"><img src={image} alt="Pratinjau gambar"/><button type="button" className="sc-chat-icon" disabled={sending} aria-label="Hapus lampiran" onClick={()=>setImage('')}><X size={17}/></button></div>}
   <div className="sc-chat-input-row">
    <input type="file" hidden ref={file} accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" onChange={e=>{const selected=e.target.files?.[0];e.target.value='';if(selected)void attach(selected);}}/>
    <button type="button" className="sc-chat-icon" aria-label="Kirim gambar" title="Kirim gambar" disabled={preparing||sending} onClick={()=>file.current?.click()}><ImagePlus size={22}/></button>
    <textarea ref={textarea} aria-label="Pesan" placeholder={preparing?'Menyiapkan gambar…':'Tulis pesan…'} rows={2} maxLength={3000} value={draft} disabled={sending} onChange={e=>setDraft(e.target.value)} onPaste={paste} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/>
    <button type="submit" className="solid sc-chat-send" disabled={sending||preparing||(!draft.trim()&&!image)} aria-label="Kirim pesan" title="Kirim pesan"><Send size={19}/></button>
   </div>
   <small>Enter untuk kirim · Shift+Enter untuk baris baru · Bisa paste gambar · Maks. 2 MB per gambar.</small>
  </form>
 </div>;
}

export default function SupportPage({user}:{user:User}){
 const [threads,setThreads]=useState<Thread[]>([]),[selected,setSelected]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true),[search,setSearch]=useState('');
 const [chatOpen,setChatOpen]=useState(false);
 const refreshRef=useRef<()=>void>(()=>{});
 useEffect(()=>{if(user.role!=='admin')return;let active=true,running=false,timer:ReturnType<typeof setTimeout>;
  async function refresh(){if(!active||running)return;clearTimeout(timer);if(document.hidden){timer=setTimeout(refresh,15000);return;}running=true;try{const data=await siteRequest<{threads:Thread[]}>(endpoint);if(active){setThreads(data.threads);setError('');setLoading(false);}}catch(e){if(active){setError((e as Error).message);setLoading(false);}}finally{running=false;if(active)timer=setTimeout(refresh,15000);}}
  refreshRef.current=()=>void refresh();const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener('visibilitychange',visible);void refresh();return()=>{active=false;refreshRef.current=()=>{};clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
 },[user.role]);
 if(user.role==='member')return <><div className="sc-portal-title"><div><p>BANTUAN</p><h1>Need Support</h1><small>Butuh bantuan? Pilih cara menghubungi admin SimpleCuan.</small></div></div>
  {chatOpen?<Conversation user={user} username={user.username} onBack={()=>setChatOpen(false)}/>:<div className="panel sc-support-options" aria-label="Pilihan bantuan">
   <button type="button" className="sc-support-choice" onClick={()=>setChatOpen(true)}>
    <span className="sc-chat-avatar"><Headset size={24}/></span>
    <span className="sc-support-choice-copy"><b>Chat Langsung Ke Support</b><small>Hubungi admin di SimpleCuan. Kirim pesan atau screenshot tanpa keluar dari website.</small></span>
    <ArrowRight className="sc-support-choice-arrow" size={20}/>
   </button>
   <a className="sc-support-choice" href={whatsApp(user.username)} target="_blank" rel="noopener noreferrer">
    <span className="sc-chat-avatar"><MessageCircle size={24}/></span>
    <span className="sc-support-choice-copy"><b>Chat Melalui WhatsApp</b><small>Lanjutkan ke WhatsApp admin dengan pesan bantuan yang sudah disiapkan.</small></span>
    <ArrowRight className="sc-support-choice-arrow" size={20}/>
   </a>
  </div>}</>;
 return <div className={'sc-support-inbox'+(selected?' has-thread':'')}>
  <div className="panel sc-support-list"><div className="sc-support-list-head"><h3>Pesan member</h3><button type="button" className="sc-chat-icon" aria-label="Segarkan percakapan" onClick={()=>refreshRef.current()}><RefreshCw size={18}/></button></div>
   <input type="search" aria-label="Cari username" placeholder="Cari member…" value={search} onChange={e=>setSearch(e.target.value)}/>
   {error&&<p className="sc-error" role="alert">{error}</p>}
   {!threads.length&&<p className="empty">{loading?'Memuat percakapan…':'Belum ada pesan dari member.'}</p>}
   {threads.filter(t=>t.username.toLowerCase().includes(search.toLowerCase())).map(t=><button type="button" key={t.username} className="sc-support-thread" aria-pressed={selected===t.username} onClick={()=>setSelected(t.username)}><span className="sc-chat-avatar">{t.username.slice(0,1).toUpperCase()}</span><span className="sc-support-thread-text"><b>{t.username}</b><small>{t.sender==='admin'?'Anda: ':''}{t.preview||'📎 Gambar'}</small><small>{time(t.created_at)}</small></span>{t.unread>0&&<span className="sc-chat-unread">{t.unread}</span>}</button>)}
  </div>
  {selected?<Conversation key={selected} user={user} username={selected} onBack={()=>setSelected('')} onRead={()=>refreshRef.current()}/>:<div className="panel sc-chat sc-chat-empty"><MessageCircle size={36}/><b>Pilih percakapan</b><small>Balas pesan member di sini.</small></div>}
 </div>;
}
