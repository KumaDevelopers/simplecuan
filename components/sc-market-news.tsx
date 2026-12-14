"use client";
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight,Newspaper,RefreshCw,Search,X} from 'lucide-react';
import {newsContext} from '../lib/news-context.mjs';
import type {NewsArticle} from '../lib/market-news.mjs';
import {formatDate,siteRequest} from './sc-shared';

type Feed={articles:NewsArticle[];sources:{name:string;url:string;count:number}[];updatedAt:string};
type Detail={summary:string|null;url:string|null;kind?:string;highlights?:string[];priceFacts?:string[];articleRead?:boolean};
const categories=['Semua','Emas','Forex','Kripto','Makro'];

function ArticlePreview({article,onClose}:{article:NewsArticle;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [detail,setDetail]=useState<Detail>({summary:article.summary??null,url:article.url});
 const [busy,setBusy]=useState(true);
 useEffect(()=>{
  const el=dialog.current;if(!el)return;
  if(!el.open)el.showModal();
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previousOverflow;};
 },[]);
 useEffect(()=>{
  let active=true;
  const params=new URLSearchParams({source:article.source,url:article.url,title:article.title});
  siteRequest<Detail>('/api/kabar/detail?'+params.toString(),undefined,'GET',28000)
   .then(data=>{if(active)setDetail(previous=>data.kind==='generated'?data:{...previous,...data,summary:(data.summary?.length||0)>(previous.summary?.length||0)?data.summary:previous.summary,url:data.url||previous.url});})
   .catch(()=>{})
   .finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;};
 },[article]);
 const sourceUrl=detail.url||article.url;
 const viaGoogle=new URL(sourceUrl).hostname==='news.google.com';
 const close=()=>dialog.current?.close();
 return <dialog ref={dialog} className="sc-news-dialog" aria-labelledby="sc-news-dialog-title" onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="sc-news-dialog-shell">
     <header className="sc-news-dialog-head"><span><Newspaper size={18}/> Ringkasan berita</span><button type="button" className="sc-news-dialog-close" aria-label="Tutup ringkasan" onClick={close} autoFocus><X size={21}/></button></header>
     <div className="sc-news-dialog-body">
       <div className="sc-news-dialog-meta"><b>{article.source}</b><span>{article.category}</span>{article.publishedAt&&<time dateTime={article.publishedAt}>{formatDate(article.publishedAt)} WIB</time>}</div>
       <h2 id="sc-news-dialog-title">{article.title}</h2>
       <div className="sc-news-preview-box" aria-live="polite">
         <h3>{detail.kind==='generated'?'Ringkasan dan penjelasan':'Inti berita'}</h3>
         {detail.summary?<><div className="sc-news-summary-text">{detail.summary.split(/\n+/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div><small>{detail.kind==='generated'?'Ringkasan AI berdasarkan teks publik penerbit; periksa sumber untuk konteks lengkap.':'Deskripsi penerbit; bukan rangkuman lengkap jika isi artikel tidak tersedia.'}</small></>:!busy?<p>Ringkasan belum tersedia dari media ini. Buka sumber untuk membaca isi beritanya.</p>:null}{busy&&<p className="sc-news-loading"><RefreshCw size={16} className="sc-news-spin"/> Mencari ringkasan lebih lengkap…</p>}
       </div>
       {!busy&&detail.kind!=='generated'&&<>
        {!!detail.priceFacts?.length&&<div className="sc-news-context"><h3>Daftar harga yang disebut artikel</h3><ul>{detail.priceFacts.map(point=><li key={point}>{point}</li>)}</ul><small>Angka yang ditemukan pada artikel. Daftar mungkin tidak lengkap; cek sumber untuk merek, satuan dan harga lainnya.</small></div>}
        {!!detail.highlights?.length&&<div className="sc-news-context"><h3>Data penting dari artikel</h3><ul>{detail.highlights.map((point,index)=><li key={index}><q>{point}</q></li>)}</ul><small>Cuplikan singkat dari artikel penerbit.</small></div>}
        <div className="sc-news-context"><h3>Konteks dan penjelasan</h3>{newsContext(article.title,article.category).map((paragraph,index)=><p key={index}>{paragraph}</p>)}<small>Penjelasan umum untuk memahami topik, bukan informasi tambahan yang diklaim berasal dari artikel. {detail.articleRead?'Baca artikel asli untuk konteks angka dan kutipan.':'Isi artikel lengkap belum dapat diakses; buka sumber untuk membaca detail yang dilaporkan.'}</small></div>
       </>}
     </div>
     <footer className="sc-news-dialog-foot"><button type="button" className="outline" onClick={close}>Tutup</button><a className="solid" href={sourceUrl} target="_blank" rel="noopener noreferrer">Baca di sumber <ArrowUpRight size={17}/></a>{viaGoogle&&<small>Tautan artikel dibuka melalui Google News.</small>}</footer>
   </div>
 </dialog>;
}

export default function MarketNews(){
 const [feed,setFeed]=useState<Feed|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[revision,refresh]=useState(0),[source,setSource]=useState(''),[category,setCategory]=useState('Semua'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const [selected,setSelected]=useState<NewsArticle|null>(null);
 useEffect(()=>{let current=true;setBusy(true);setError('');siteRequest<Feed>('/api/kabar',undefined,'GET',43000).then(data=>{if(current)setFeed(data)}).catch(()=>{if(current)setError('Berita belum dapat dimuat. Coba muat ulang.')}).finally(()=>{if(current)setBusy(false)});return()=>{current=false};},[revision]);
 const rows=(feed?.articles??[]).filter(a=>(!source||a.source===source)&&(category==='Semua'||a.category===category||(a.category==='Forex & emas'&&(category==='Forex'||category==='Emas')))&&(!query.trim()||`${a.title} ${a.source}`.toLowerCase().includes(query.trim().toLowerCase())));
 const sources=[...(feed?.sources??[])].sort((a,b)=>Number(b.count>0)-Number(a.count>0)||a.name.localeCompare(b.name,'id'));
 const size=8,total=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,total-1);
 return <section id="berita" className="sc-news-page"><div className="sc-feature-head"><div><h2><Newspaper/>Berita pasar</h2><small>{feed?`${feed.articles.length} artikel · ${feed.sources.filter(s=>s.count>0).length}/${feed.sources.length} sumber tersedia`:'Forex, emas, kripto & ekonomi'}</small></div><button className="outline sc-compact-button" disabled={busy} onClick={()=>refresh(v=>v+1)}><RefreshCw size={16}/><span>{busy?'Memuat':'Perbarui'}</span></button></div>
 <div className="sc-news-controls"><div className="sc-news-search"><Search size={17}/><input aria-label="Cari berita" placeholder="Cari berita..." value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></div><select aria-label="Sumber berita" value={source} onChange={e=>{setSource(e.target.value);setPage(0)}}><option value="">Semua sumber{feed?` (${feed.sources.length})`:''}</option>{sources.map(s=><option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}</select></div>
 <div className="sc-chip-row" aria-label="Kategori berita">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setPage(0)}}>{c}</button>)}</div>
 {error&&<p className="sc-feed-notice" role="alert">{error}</p>}
 <div className="sc-news-list">{rows.slice(current*size,(current+1)*size).map(a=><button type="button" className="sc-news-item" key={a.url} onClick={()=>setSelected(a)} aria-haspopup="dialog"><div className="sc-news-glyph"><Newspaper size={19}/></div><div className="sc-news-copy"><div className="sc-news-meta"><b>{a.source}</b><span>{a.category}</span>{a.publishedAt&&<time dateTime={a.publishedAt}>{formatDate(a.publishedAt)} WIB</time>}</div><h3>{a.title}</h3><span className="sc-news-read">Baca ringkasan</span></div><ChevronRight size={19} className="sc-news-arrow"/></button>)}</div>
 {!rows.length&&<div className="panel sc-feed-empty">{busy?'Memuat berita pasar…':feed?'Tidak ada artikel pada filter ini.':'Berita belum tersedia.'}{source&&feed?.sources.find(s=>s.name===source)&&<a className="sc-news-source-link" href={feed.sources.find(s=>s.name===source)!.url} target="_blank" rel="noopener noreferrer">Buka situs sumber <ArrowUpRight size={15}/></a>}</div>}
 {rows.length>0&&<div className="sc-list-pagination"><small>{current*size+1}–{Math.min(rows.length,(current+1)*size)} dari {rows.length}</small><div><button aria-label="Halaman sebelumnya" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><span>{current+1} / {total}</span><button aria-label="Halaman berikutnya" disabled={current+1>=total} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></div></div>}
 {feed&&<small className="sc-feed-updated">Diperiksa {formatDate(feed.updatedAt)} WIB · Baca artikel lengkap di media penerbit.</small>}
 {selected&&<ArticlePreview key={selected.url} article={selected} onClose={()=>setSelected(null)}/>}
 </section>;
}
