"use client";
import {useEffect,useState} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight,Newspaper,RefreshCw,Search} from 'lucide-react';
import type {NewsArticle} from '../lib/market-news.mjs';
import {formatDate,siteRequest} from './sc-shared';
type Feed={articles:NewsArticle[];sources:{name:string;url:string;count:number}[];updatedAt:string};
const categories=['Semua','Emas','Forex','Kripto','Makro'];
export default function MarketNews(){
 const [feed,setFeed]=useState<Feed|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[revision,refresh]=useState(0),[source,setSource]=useState(''),[category,setCategory]=useState('Semua'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 useEffect(()=>{let current=true;setBusy(true);setError('');siteRequest<Feed>('/api/kabar').then(data=>{if(current)setFeed(data)}).catch(()=>{if(current)setError('Berita belum dapat dimuat. Coba muat ulang.')}).finally(()=>{if(current)setBusy(false)});return()=>{current=false};},[revision]);
 const rows=(feed?.articles??[]).filter(a=>(!source||a.source===source)&&(category==='Semua'||a.category===category||(a.category==='Forex & emas'&&(category==='Forex'||category==='Emas')))&&(!query.trim()||`${a.title} ${a.source}`.toLowerCase().includes(query.trim().toLowerCase())));
 const size=8,total=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,total-1);
 return <section id="berita" className="sc-news-page"><div className="sc-feature-head"><div><h2><Newspaper/>Berita pasar</h2><small>{feed?`${feed.articles.length} artikel · ${feed.sources.filter(s=>s.count>0).length} sumber`:'Forex, emas, kripto & ekonomi'}</small></div><button className="outline sc-compact-button" disabled={busy} onClick={()=>refresh(v=>v+1)}><RefreshCw size={16}/><span>{busy?'Memuat':'Perbarui'}</span></button></div>
 <div className="sc-news-controls"><div className="sc-news-search"><Search size={17}/><input aria-label="Cari berita" placeholder="Cari berita..." value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></div><select aria-label="Sumber berita" value={source} onChange={e=>{setSource(e.target.value);setPage(0)}}><option value="">Semua sumber</option>{feed?.sources.map(s=><option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}</select></div>
 <div className="sc-chip-row" aria-label="Kategori berita">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setPage(0)}}>{c}</button>)}</div>
 {error&&<p className="sc-feed-notice" role="alert">{error}</p>}
 <div className="sc-news-list">{rows.slice(current*size,(current+1)*size).map(a=><a className="sc-news-item" key={a.url} href={a.url} target="_blank" rel="noopener noreferrer"><div className="sc-news-glyph"><Newspaper size={19}/></div><div className="sc-news-copy"><div className="sc-news-meta"><b>{a.source}</b><span>{a.category}</span>{a.publishedAt&&<time dateTime={a.publishedAt}>{formatDate(a.publishedAt)} WIB</time>}</div><h3>{a.title}</h3></div><ArrowUpRight size={17} className="sc-news-arrow"/></a>)}</div>
 {!rows.length&&<div className="panel sc-feed-empty">{busy?'Memuat berita pasar…':feed?'Tidak ada artikel pada filter ini.':'Berita belum tersedia.'}{source&&feed?.sources.find(s=>s.name===source)&&<a className="sc-news-source-link" href={feed.sources.find(s=>s.name===source)!.url} target="_blank" rel="noopener noreferrer">Buka situs sumber <ArrowUpRight size={15}/></a>}</div>}
 {rows.length>0&&<div className="sc-list-pagination"><small>{current*size+1}–{Math.min(rows.length,(current+1)*size)} dari {rows.length}</small><div><button aria-label="Halaman sebelumnya" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><span>{current+1} / {total}</span><button aria-label="Halaman berikutnya" disabled={current+1>=total} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></div></div>}
 {feed&&<small className="sc-feed-updated">Diperiksa {formatDate(feed.updatedAt)} WIB · Baca artikel lengkap di media penerbit.</small>}
 </section>;
}
