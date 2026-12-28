"use client";
import {useContext,useState,useEffect} from 'react';
import {Gauge,ChevronDown,RefreshCw,Info,Clock3,Radio} from 'lucide-react';
import {byId} from '../lib/instruments.mjs';
import {verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {symbols,periods,tags,labels} from '../lib/sentiment.mjs';
import {SentimentContext,type Reading} from './sentiment-feed';
import './sc-sentiment.css';

const date=(time:number,day=false)=>new Date(time*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...(day?{day:'numeric',month:'short'}:{}),hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).replace('.',':');
const point=(a:number)=>[110-93*Math.cos(a*Math.PI/180),109-93*Math.sin(a*Math.PI/180)].join(' ');
function Dial({row}:{row:Reading|null}){
 const [ready,setReady]=useState(false);
 useEffect(()=>{const t=setTimeout(()=>setReady(true),80);return()=>clearTimeout(t)},[]);
 return <svg viewBox="0 0 220 125" className="sm-dial" aria-hidden="true">
  {[0,1,2,3,4].map(i=><path key={i} d={'M '+point(i*36+4.4)+' A 93 93 0 0 1 '+point((i+1)*36-4.4)} fill="none" stroke={row?'var(--s'+i+')':'var(--line)'} strokeWidth="10" strokeLinecap="round"/>)}
  {row&&<><g className="sm-needle" style={{transform:'rotate('+(ready?row.score*86:0)+'deg)'}}><path d="M105 109 Q109 34 110 33 Q111 34 115 109Z" fill="currentColor"/></g>
  <circle cx="110" cy="109" r="9" fill="currentColor"/><circle cx="110" cy="109" r="3" fill="var(--portal-surface)"/></>}
 </svg>
}
const names=['1 menit','5 menit','15 menit','30 menit','1 jam','4 jam','1 hari','1 minggu'];
function Card({i,row,waiting}:{i:number;row:Reading|null;waiting:boolean}){
 return <article className={'sm-card'+(row?.stale?' sm-old':'')} style={{animationDelay:i*45+'ms'}}>
  <div className="sm-frame"><strong>{tags[i]}</strong><span>{names[i]}</span></div>
  <Dial row={row}/>
  <div className="sm-label" style={{color:row?'var(--s'+row.rating+')':'var(--muted)'}}>{row?labels[row.rating]:waiting?'Memuat…':'Tidak tersedia'}</div>
  <div className="sm-votes">{['Sell','Neutral','Buy'].map((word,j)=><div key={word}><span>{word}</span><b>{row?[row.sell,row.neutral,row.buy][j]:'–'}</b></div>)}</div>
  <div className="sm-time"><Clock3 size={12}/>{row?(row.stale?'Tertunda · ':'')+date(row.end,i>4||row.stale):'Menunggu data'}</div>
 </article>
}
export default function SentimentPage(){
 const ctx=useContext(SentimentContext);
 if(!ctx)return null;
 const {symbol,select,data,busy,error,refresh}=ctx;
 const market=byId[symbol],golden=verifiedGoldenMarkets.includes(symbol);
 const rows=data?.rows??[],fresh=rows.filter(x=>x&&!x.stale);
 return <section className="sm-page">
  <div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Sentimen Market</h1></div>
   <button className="sm-refresh" type="button" onClick={refresh} disabled={busy} aria-label="Perbarui sentimen"><RefreshCw size={16}/><span>Perbarui</span></button></div>
  <div className="sm-bar">
   <div className="sm-select"><span className="sm-asset">{market.mark}</span><div><strong>{symbol}</strong><span>{market.name}</span></div><ChevronDown size={18}/>
    <select aria-label="Pilih market" value={symbol} onChange={e=>select(e.target.value)}>
    {['Azusa Golden','Azusa Premium'].map((name,i)=><optgroup label={name} key={name}>
     {symbols.filter(id=>verifiedGoldenMarkets.includes(id)===(i===0)).map(id=><option key={id} value={id}>{id} · {byId[id].name}</option>)}
    </optgroup>)}</select>
   </div>
   <div className="sm-info"><b>{golden?'Azusa Golden':'Azusa Premium'}</b><span>{data?.source??'Menghubungkan…'}</span></div>
   <div className="sm-info sm-status" role="status"><b><Radio size={15}/>{error?'Feed tidak tersedia':!data?'Mengambil data…':fresh.length+' dari 8 terkini'}</b><span>{data?'Dicek '+date(data.at)+' WIB':'Candle tertutup'}</span></div>
  </div>
  <div className="sm-caption"><span><Gauge size={17}/> Ringkasan teknikal</span><small>Waktu penutupan · WIB</small></div>
  {error&&<p role="alert" className="sm-warning">Data pasar belum tersedia. Sistem akan mencoba lagi secara otomatis.</p>}
  <div className="sm-grid" aria-busy={busy}>
   {periods.map((tf,i)=><Card key={symbol+tf} i={i} row={rows[i]??null} waiting={!error&&!data}/>)}
  </div>
  <div className="sm-key">{labels.map((s,i)=><span key={s}><i style={{background:'var(--s'+i+')'}}/>{s}</span>)}</div>
  <details><summary><Info size={16}/> Cara membaca sentimen</summary>
   <p>Jarum merangkum 25 penilaian teknikal dari tren rata-rata bergerak, momentum, posisi dalam rentang harga dan arah candle. Skor = (Buy − Sell) ÷ 25. Mulai ±20% masuk Buy atau Sell, mulai ±60% masuk kategori Strong. Angka menunjukkan jumlah penilaian, bukan persentase trader atau peluang menang.</p>
   <p>Hanya candle tertutup yang digunakan. Data tertunda menunjukkan kondisi terakhir, termasuk ketika pasar tutup. Notifikasi mengikuti perubahan kategori pada market terakhir yang dipilih saat workspace terlihat. Di halaman lain, pengecekan dilakukan tiap 5 menit dan tanpa M1.</p>
  </details>
 </section>
}
