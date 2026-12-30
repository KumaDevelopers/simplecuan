"use client";
import {removedMarkets} from '../lib/market-december.mjs';
import {useState} from 'react';
import {Download} from 'lucide-react';
import {download} from './use-persisted';
import {currentRows,combinedDaily} from '../lib/golden-combined.mjs';
import {markets} from '../lib/instruments.mjs';
import {totals} from '../lib/market-policy.mjs';

function save(name:string,value:unknown){
 download(name+'.json',JSON.stringify(value,null,2),'application/json');
}
export function GoldenDownload({symbol,state}:{symbol:string;state:any}){
 const [busy,set]=useState(false),[error,fail]=useState('');
 async function run(){
  set(true);fail('');
  try{
   let book=state;
   if(!book?.report||!book.frames?.['5m']?.bars?.length||book.market?.id!==symbol){
    const res=await fetch('/api/golden-shared?symbol='+encodeURIComponent(symbol)+'&revision=-1',{cache:'no-store',signal:AbortSignal.timeout(58000)});
    if(!res.ok)throw Error();
    const packet=await res.json();book={...packet.data,revision:packet.revision};
   }
   if(book.market?.id!==symbol||!book.report||!book.frames?.['5m']?.bars?.length)throw Error();
   const report=book.report,asOf=report.evaluatedAt;
   const combinedOriginal=currentRows({...book,signals:report.signals});
   const frames=Object.fromEntries(Object.entries(book.frames).map(([tf,x]:[string,any])=>[tf,x.bars]));
   const frameAvailability=Object.fromEntries(Object.entries(book.frames).map(([tf,x]:[string,any])=>[tf,{available:!x.error,checkedAt:x.checkedAt}]));
   save('Golden-Diagnostic-'+symbol+'-'+Math.floor(asOf),{...report,schemaVersion:4,market:symbol,asOf,source:book.source,frames,frameAvailability,
    costs:JSON.parse(book.costKey||'null'),serverRevision:book.revision,engineVersion:report.version,reportVersion:report.version,
    newsSchedule:book.newsSchedule,combinedOriginal,combined:{signals:combinedOriginal,daily:combinedDaily(combinedOriginal,asOf)},replay:book.replayReport});
  }catch{fail('Data '+symbol+' belum tersedia. Perbarui market dan coba lagi.')}
  finally{set(false)}
 }
 return <><button type="button" className="subtle-button" disabled={busy} onClick={run}><Download size={15}/>{busy?'Memuat…':'Unduh diagnostik '+symbol}</button>{error&&<small role="alert">{error}</small>}</>;
}
type Engine='Golden'|'Premium';
export function BoardDownloads({feed}:{feed?:any}){
 const [open,toggle]=useState(false),[error,fail]=useState('');
 function exportOne(engine:Engine){
  try{
   const symbols=markets.filter(m=>engine==='Premium'?m.category==='Forex'&&!removedMarkets.includes(m.id):m.category==='Crypto'||m.id==='XAUUSD').map(m=>m.id);
   const rows=feed.rows.filter((s:any)=>symbols.includes(s.market));
   const pairs=Object.fromEntries(symbols.map(id=>[id,{...totals(rows.filter((s:any)=>s.market===id)),blocked:feed.blocked?.includes(id)??false,version:feed.engines?.[id],scanner:feed.diagnostics?.[id]}]));
   save('Azusa-'+engine+'-diagnostic',{schemaVersion:4,engine,at:feed.at,cutoff:feed.cutoff,pairs,rows,totals:totals(rows)});
  }catch{fail('Unduhan gagal. Coba lagi dari tombol masing-masing.')}
 }
 return <div className="az-download"><button type="button" disabled={!feed} aria-expanded={open} onClick={()=>{fail('');toggle(true);exportOne('Premium');exportOne('Golden')}}><Download size={16}/> Unduh 2 file</button>
 {open&&<div className="az-files"><strong>Diagnostik Signal Market</strong><small>Jika browser hanya menyimpan satu file, unduh sisanya di sini.</small>
 {(['Premium','Golden'] as const).map(e=><button type="button" key={e} onClick={()=>exportOne(e)}>Azusa {e} · JSON</button>)}
 {error&&<small role="alert">{error}</small>}<button type="button" onClick={()=>toggle(false)}>Tutup</button></div>}</div>
}
