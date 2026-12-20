"use client";
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Newspaper,RefreshCw,Search,X} from 'lucide-react';
import {newsCache} from '../lib/news-cache';

import type {NewsArticle} from '../lib/market-news.mjs';
import {isRecentNews,NEWS_PAGE_SIZE,NEWS_CATEGORIES,NEWS_RETENTION_DAYS,newsDateWib,minNewsDateWib} from '../lib/news-retention.mjs';
import {formatDate,siteRequest} from './sc-shared';

type Feed={latestArticle?:string|null;articles:NewsArticle[];sources:{name:string;url:string;count:number}[];updatedAt:string|null;total:number;totalArticles:number;page:number;pageSize:number;refreshing:boolean;refreshError:boolean};
type Detail={summary:string|null;url:string|null;kind?:string;highlights?:string[];priceFacts?:string[];articleRead?:boolean;canGenerate?:boolean};
const categories=NEWS_CATEGORIES;

const pages=newsCache<Feed>(12,v=>v.refreshing?3000:60000);
const previews=newsCache<Detail>(80,v=>v.summary||v.articleRead?600000:15000);
const summaries=newsCache<Detail>(80,v=>v.kind==='generated'?600000:60000);
function endpoint(article:NewsArticle){
 const params=new URLSearchParams({source:article.source,url:article.url,title:article.title});
 return '/api/kabar/detail?'+params.toString();
}
function preview(article:NewsArticle,force=false){
 const key=endpoint(article);
 return previews.load(key,()=>siteRequest<Detail>(key+'&preview=1'+(force?'&retry=1':''),undefined,'GET',12000),force);
}
let warming=false;
function warm(article:NewsArticle){
 if(warming||summaries.peek(endpoint(article))||previews.peek(endpoint(article)))return;
 if(document.visibilityState!=='visible'||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
 warming=true;void preview(article).catch(()=>{}).finally(()=>{warming=false;});
}
function displayDetail(article:NewsArticle,data?:Detail):Detail{
 if(data?.kind==='generated'||(data?.summary&&(!article.summary||data.kind!=='excerpt'||data.summary.length>=article.summary.length)))return data;
 return {...data,summary:article.summary??null,kind:article.summary?'publisher':undefined,url:data?.url||article.url};
}

function ArticlePreview({article,onClose}:{article:NewsArticle;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const key=endpoint(article);
 const cached=summaries.peek(key)?.kind==='generated'?summaries.peek(key):previews.peek(key);
 const [detail,setDetail]=useState<Detail>(()=>displayDetail(article,cached));
 const [busy,setBusy]=useState(!cached),[enriching,setEnriching]=useState(false),[failed,setFailed]=useState(false),[attempt,retry]=useState(0);
 useLayoutEffect(()=>{
  const el=dialog.current;if(!el)return;
  if(!el.open)el.showModal();
  // Native modal makes the rest of the page inert without restyling the body.
 },[]);
 useEffect(()=>{
  let active=true;
  async function read(){
   const full=summaries.peek(key);
   if(full?.kind==='generated'){setDetail(displayDetail(article,full));setBusy(false);return;}
   setFailed(false);
   const data=await preview(article,attempt>0);
   if(!active)return;
   setDetail(displayDetail(article,data));
   setBusy(false);
   if(data.canGenerate){
    // The publisher preview stays visible and interactive while optional AI runs.
    setEnriching(true);
    try{
     const enriched=await summaries.load(key,()=>siteRequest<Detail>(key,undefined,'GET',26000));
     if(active&&enriched.kind==='generated')setDetail(enriched);
    }catch{/* Keep the sourced preview if AI is unavailable. */}
    finally{if(active)setEnriching(false);}
   }
  }
  void read().catch(()=>{if(active){setBusy(false);setFailed(true);}});
  return()=>{active=false;};
 },[article,key,attempt]);
 const sourceUrl=detail.url||article.url;
 const close=()=>dialog.current?.close();
 return <dialog ref={dialog} className="sc-news-dialog" aria-labelledby="sc-news-dialog-title" onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="sc-news-dialog-shell">
     <header className="sc-news-dialog-head"><span><Newspaper size={18}/> Ringkasan berita</span><button type="button" className="sc-news-dialog-close" aria-label="Tutup ringkasan" onClick={close} autoFocus><X size={21}/></button></header>
     <div className="sc-news-dialog-body">
       <div className="sc-news-dialog-meta"><b>{article.source}</b><span>{article.category}</span>{article.publishedAt&&<time dateTime={article.publishedAt}>{formatDate(article.publishedAt)} WIB</time>}</div>
       <h2 id="sc-news-dialog-title">{article.title}</h2>
       <div className="sc-news-preview-box" aria-live="polite">
         <h3>{detail.kind==='generated'?'Ringkasan dan penjelasan':detail.summary?'Inti berita':busy?'Memeriksa sumber':'Artikel belum dapat dibaca'}</h3>
         {detail.summary?<><div className="sc-news-summary-text">{detail.summary.split(/\n+/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div><small>{detail.kind==='generated'?'Ringkasan AI berdasarkan teks publik penerbit.':detail.kind==='excerpt'?'Cuplikan isi artikel yang dapat dibaca secara publik.':'Cuplikan dari sumber asli.'}</small></>:!busy&&<p>Isi artikel belum tersedia dari {article.source}. Buka artikel asli atau coba lagi.</p>}
         {(busy||enriching)&&<p className="sc-news-loading"><RefreshCw size={16} className="sc-news-spin"/> {busy?'Mengambil informasi dari penerbit…':'Menyusun ringkasan lebih lengkap…'}</p>}
         {!busy&&!enriching&&(failed||!detail.summary)&&<button type="button" className="outline sc-news-retry" onClick={()=>{setBusy(true);retry(v=>v+1)}}><RefreshCw size={14}/> Coba ambil ulang</button>}
       </div>
       {detail.kind!=='generated'&&<>
        {!!detail.priceFacts?.length&&<div className="sc-news-context"><h3>Daftar harga yang disebut artikel</h3><ul>{detail.priceFacts.map(point=><li key={point}>{point}</li>)}</ul><small>Angka yang ditemukan pada artikel. Daftar mungkin tidak lengkap; cek sumber untuk merek, satuan dan harga lainnya.</small></div>}
        {!!detail.highlights?.length&&<div className="sc-news-context"><h3>Data penting dari artikel</h3><ul>{detail.highlights.map((point,index)=><li key={index}><q>{point}</q></li>)}</ul><small>Cuplikan singkat dari artikel penerbit.</small></div>}

       </>}
     </div>
     <footer className="sc-news-dialog-foot"><button type="button" className="outline" onClick={close}>Tutup</button><a className="solid" href={sourceUrl} target="_blank" rel="noopener noreferrer">Baca di sumber <ArrowUpRight size={17}/></a></footer>
   </div>
 </dialog>;
}

export default function MarketNews(){
 const [feed,setFeed]=useState<Feed|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[revision,refresh]=useState(0),[source,setSource]=useState(''),[category,setCategory]=useState('Semua'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const [dateMode,setDateMode]=useState<'all'|'today'|'yesterday'|'date'>('all');
 const [pickedDate,setPickedDate]=useState('');
 const [availableSources,setAvailableSources]=useState<Feed['sources']>([]);
 const today=newsDateWib(),minDate=minNewsDateWib();
 const yesterday=new Date(Date.parse(today+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const archiveDates=Array.from({length:NEWS_RETENTION_DAYS+1},(_,i)=>new Date(Date.parse(today+'T00:00:00Z')-i*86400000).toISOString().slice(0,10)).filter(d=>d>=minDate);
 const date=dateMode==='today'?today:dateMode==='yesterday'?yesterday:dateMode==='date'?(pickedDate>=minDate&&pickedDate<=today?pickedDate:minDate):'';
 const readableDate=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const shortDate=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
 const rangeLabel=dateMode==='today'?'Hari ini':dateMode==='yesterday'?'Kemarin':date?readableDate(date):'7 hari terakhir';
 const filtered=!!(source||query.trim()||category!=='Semua'||dateMode!=='all');
 function resetFilters(){setSource('');setQuery('');setCategory('Semua');setDateMode('all');setPickedDate('');setPage(0);}

 const chooseDate=(mode:typeof dateMode)=>{setDateMode(mode);setPage(0);};
 const [selected,setSelected]=useState<NewsArticle|null>(null);
 const selectedRef=useRef<NewsArticle|null>(null),hoverTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function selectArticle(article:NewsArticle|null){selectedRef.current=article;clearTimeout(hoverTimer.current);setSelected(article);}
 function scheduleWarm(article:NewsArticle){clearTimeout(hoverTimer.current);hoverTimer.current=setTimeout(()=>{if(!selectedRef.current)warm(article);},180);}
 useEffect(()=>()=>clearTimeout(hoverTimer.current),[]);
 // Fetch one filtered page, debounce text input, and keep an open tab current.
 useEffect(()=>{
  let current=true,running=false,retry:ReturnType<typeof setTimeout>|undefined;
  const params=new URLSearchParams({source,category,q:query,page:String(page),date});
  const key='/api/kabar?'+params.toString();
  const cached=pages.peek(key);
  setFeed(cached??null);if(cached)setAvailableSources(cached.sources);setBusy(!cached);setError('');
  async function load(){
   if(running||!current||selectedRef.current)return;
   running=true;
   clearTimeout(retry);
   try{
    const data=await pages.load(key,()=>siteRequest<Feed>(key,undefined,'GET',12000),true);
    if(current){
     setFeed(data);setAvailableSources(data.sources);setError('');
     if(data.refreshing)retry=setTimeout(()=>{if(document.visibilityState==='visible')void load();},data.totalArticles?8000:2500);
    }
   }catch(e){if(current)setError((e as Error).message||'Berita belum dapat dimuat. Coba muat ulang.');}
   finally{running=false;if(current)setBusy(false);}
  }
  const debounce=query?setTimeout(()=>void load(),200):undefined;
  if(!query)void load();
  const timer=setInterval(()=>{if(document.visibilityState==='visible')void load();},60000);
  const visible=()=>{if(document.visibilityState==='visible')void load();};
  document.addEventListener('visibilitychange',visible);
  return()=>{current=false;clearTimeout(retry);clearTimeout(debounce);clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
 },[source,category,query,page,date,revision]);
 useEffect(()=>{
  if(feed&&source&&!feed.sources.some(s=>s.name===source)){setSource('');setPage(0);}
 },[feed,source]);
 // Server enforces the seven-day boundary; the local check also hides an article
 // that expires while a tab is open, even if the refresh request is still pending.
 const rows=(feed?.articles??[]).filter(a=>isRecentNews(a)&&a.summary?.trim());
 const sources=[...(feed?.sources??availableSources)].sort((a,b)=>Number(b.count>0)-Number(a.count>0)||a.name.localeCompare(b.name,'id'));
 const size=feed?.pageSize??NEWS_PAGE_SIZE,total=Math.max(1,Math.ceil((feed?.total??0)/size)),current=feed?.page??0;
 return <section id="berita" className="sc-news-page"><div className="sc-feature-head"><div><h2><Newspaper/>Berita pasar</h2><small>{feed?`${feed.totalArticles.toLocaleString('id-ID')} artikel · ${feed.sources.length} sumber · 7 hari terakhir`:'Forex, emas, kripto & ekonomi · 7 hari terakhir'}</small></div><button className="outline sc-compact-button" disabled={busy} onClick={()=>refresh(v=>v+1)}><RefreshCw size={16}/><span>{busy?'Memuat':'Perbarui'}</span></button></div>
 <div className="sc-news-filter-panel" aria-label="Filter berita">
  <div className="sc-news-filter-head"><b>Filter berita</b><button type="button" className="sc-news-reset" onClick={resetFilters} disabled={!filtered}>Reset filter</button></div>
  <div className="sc-news-filter-fields">
   <div className="sc-news-field"><label htmlFor="news-search">Pencarian</label><div className="sc-news-search"><Search size={18}/><input id="news-search" type="search" placeholder="Cari judul berita..." value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>{query&&<button type="button" className="sc-news-clear" aria-label="Hapus pencarian" onClick={()=>{setQuery('');setPage(0)}}><X size={16}/></button>}</div></div>
   <div className="sc-news-field"><label htmlFor="news-source">Sumber berita</label><div className="sc-news-select-wrap"><select id="news-source" value={source} onChange={e=>{setSource(e.target.value);setPage(0)}}><option value="">Semua sumber</option>{sources.map(s=><option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}</select><ChevronDown size={16} aria-hidden="true"/></div></div>
  </div>
  <div className="sc-news-filter-group"><div className="sc-news-field-label" id="news-period-label"><CalendarDays size={16}/> Periode berita <span>WIB</span></div>
   <div className="sc-news-period-grid" role="group" aria-labelledby="news-period-label">
    <button type="button" aria-pressed={dateMode==='all'} onClick={()=>chooseDate('all')}>7 hari terakhir</button>
    <button type="button" aria-pressed={dateMode==='today'} onClick={()=>chooseDate('today')}>Hari ini</button>
    <button type="button" aria-pressed={dateMode==='yesterday'} onClick={()=>chooseDate('yesterday')}>Kemarin</button>
    <div className="sc-news-select-wrap sc-news-date-select" data-active={dateMode==='date'}><select aria-label="Pilih tanggal berita WIB" value={dateMode==='date'?date:''} onChange={e=>{if(e.target.value){setPickedDate(e.target.value);chooseDate('date')}else chooseDate('all')}}><option value="">Pilih tanggal</option>{archiveDates.map(d=><option key={d} value={d}>{shortDate(d)}</option>)}</select><ChevronDown size={16} aria-hidden="true"/></div>
   </div>
  </div>
  <div className="sc-news-filter-group"><div className="sc-news-field-label" id="news-category-label">Kategori</div><div className="sc-news-category-grid" role="group" aria-labelledby="news-category-label">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setPage(0)}}>{c}</button>)}</div></div>
 </div>
 <div className="sc-news-results-head" aria-live="polite"><b>{busy?'Memuat berita…':feed?feed.total.toLocaleString('id-ID')+' artikel':'Berita pasar'}</b><span>{rangeLabel}{category!=='Semua'?' · '+category:''}</span></div>
 {error&&<p className="sc-feed-notice" role="alert">{error}</p>}
 {feed?.refreshing&&<p className="sc-feed-notice">{feed.totalArticles?'Sumber berita sedang diperbarui. Arsip yang tersedia tetap dapat dibaca.':'Mengumpulkan berita dari seluruh sumber…'}</p>}
 {!feed?.refreshing&&feed?.refreshError&&<p className="sc-feed-notice">Sumber belum mengirim berita baru. Artikel yang masih tersimpan tetap ditampilkan.</p>}
 <div className="sc-news-list" aria-busy={busy}>{!busy&&rows.map(a=>{
   const key=endpoint(a);
   const card=<><div className="sc-news-glyph"><Newspaper size={19}/></div><div className="sc-news-copy"><div className="sc-news-meta"><b>{a.source}</b><span>{a.category}</span>{a.publishedAt&&<time dateTime={a.publishedAt}>{formatDate(a.publishedAt)} WIB</time>}</div><h3>{a.title}</h3><span className="sc-news-read">Baca ringkasan</span></div><ChevronRight size={19} className="sc-news-arrow"/></>;
   return <button type="button" className="sc-news-item" key={key} onPointerEnter={()=>scheduleWarm(a)} onPointerLeave={()=>clearTimeout(hoverTimer.current)} onFocus={()=>scheduleWarm(a)} onBlur={()=>clearTimeout(hoverTimer.current)} onClick={()=>selectArticle(a)} aria-haspopup="dialog">{card}</button>;
 })}</div>
 {(busy||!rows.length)&&<div className="panel sc-feed-empty">{busy?'Memuat berita pasar…':feed?'Tidak ada artikel pada filter ini.':'Berita belum tersedia.'}{!busy&&source&&feed?.sources.find(s=>s.name===source)&&<a className="sc-news-source-link" href={feed.sources.find(s=>s.name===source)!.url} target="_blank" rel="noopener noreferrer">Buka situs sumber <ArrowUpRight size={15}/></a>}</div>}
 {!!feed?.total&&<div className="sc-list-pagination"><small>{current*size+1}–{Math.min(feed.total,(current+1)*size)} dari {feed.total.toLocaleString('id-ID')}</small><div><button aria-label="Halaman sebelumnya" disabled={busy||current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><span>{current+1} / {total}</span><button aria-label="Halaman berikutnya" disabled={busy||current+1>=total} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></div></div>}
 {feed?.updatedAt&&<small className="sc-feed-updated">Sinkronisasi {formatDate(feed.updatedAt)} WIB{feed.latestArticle&&" · Artikel terbaru "+formatDate(feed.latestArticle)+" WIB"}</small>}
 {selected&&<ArticlePreview key={selected.url} article={selected} onClose={()=>selectArticle(null)}/>}
 </section>;
}
