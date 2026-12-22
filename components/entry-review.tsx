"use client";
import {useEffect,useState} from 'react';
import type {GoldenSignal} from '../lib/golden-types';
import {day,done,totals} from '../lib/market-policy.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import './entry-review.css';
type Row=GoldenSignal & {pips?:number|null};
type Book=Record<string,{until:number;old:Row[];new:Row[]}>;
const clock=(t:number)=>new Date(t*1000).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}).replace('.',':');
const fmt=(v:number)=>v.toFixed(1).replace('.',',');
export default function EntryReview({pair,actual,onFocus}:{pair:string;actual:Row[];onFocus?:(s:GoldenSignal|null)=>void}){
 const [open,setOpen]=useState(false),[data,set]=useState<Book>(),[fail,error]=useState(false);
 const [choice,pick]=useState('BTCUSDT'),[date,change]=useState('22'),[before,toggle]=useState(false);
 const id=pair||choice,gold=id==='XAUUSD',dt=gold?'22':date;
 useEffect(()=>{
  if(!open||data)return;
  const c=new AbortController();error(false);
  fetch('/api/entry-review',{cache:'no-store',signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>{if(!c.signal.aborted)error(true)});
  return ()=>c.abort();
 },[open,data]);
 if(!['BTCUSDT','XAUUSD'].includes(id))return null;
 const book=data?.[id];
 const match=(s:Row)=>s.market===id&&s.createdAt<=(book?.until??0)&&day(s.createdAt)==='2026-12-'+dt&&!s.reverseAtActivation;
 const original=actual.filter(s=>s.mode==='live'&&match(s)&&s.resolvedAt!=null&&s.resolvedAt<=(book?.until??0)).map(s=>({...s,pips:s.pips??goldenRealizedAmount(s,byId[id])?.value}));
 const old=book?.old.filter(match)??[],after=book?.new.filter(match)??[],shown=before?old:after;
 function row(label:string,list:Row[]){
  const t=totals(list);
  return <tr key={label}><th>{label}</th><td>{t.n}</td><td>{t.wr==null?'—':fmt(t.wr)+'%'}</td><td>{fmt(t.profit)}</td><td>{fmt(t.loss)}</td><td><b>{fmt(t.net)}</b></td></tr>
 }
 return <details className="entry-review" onToggle={e=>{setOpen(e.currentTarget.open);if(!e.currentTarget.open)onFocus?.(null)}}>
 <summary>Uji ulang entry &amp; exit · 21–22 Des 2026</summary>
 {open&&(!book?<p>{fail?'Gagal memuat. Tutup lalu buka lagi.':'Memuat perbandingan…'}</p>:<>
 <div className="er-tools">{!pair&&<select value={choice} aria-label="Pair simulasi" onChange={e=>pick(e.target.value)}><option>BTCUSDT</option><option>XAUUSD</option></select>}
 {!gold&&<select value={date} aria-label="Tanggal rilis simulasi" onChange={e=>{change(e.target.value);onFocus?.(null)}}><option value="21">21 Des</option><option value="22">22 Des</option></select>}
 <b>{id} · {dt} Des · {dt==='21'?'sehari penuh':clock(book.until)} WIB</b></div>
 <div className="er-scroll"><table><thead><tr><th>Sumber</th><th>Tutup</th><th>WR</th><th>Profit</th><th>Rugi</th><th>Neto</th></tr></thead>
 <tbody>{row('LIVE asli',original)}{row('Uji awal',old)}{row('Uji baru',after)}</tbody></table></div>
 <p>Dalam pip setelah biaya, berdasarkan tanggal rilis. Simulasi tiap menit dengan fundamental netral dan blok ADP. {gold?'Gold memakai M5 hingga M1 siap. ':''}Riwayat LIVE tersimpan terpisah.</p>
 <div className="er-tools"><select value={before?'old':'new'} aria-label="Daftar entry" onChange={e=>{toggle(e.target.value==='old');onFocus?.(null)}}><option value="new">Baru · {gold?'4.6.46':'4.6.57'}</option><option value="old">Awal · {dt==='21'?'4.6.57 → 4.6.64':'4.6.64'}</option></select>
 <span>{shown.length} order · {shown.filter(s=>s.status==='cancelled').length} batal</span></div>
 {shown.map(s=><div key={s.id} className="er-trade"><b>{clock(s.createdAt)} · {s.side.toUpperCase()} {s.timeframe} · {s.entry}</b>
 <span>{s.status.toUpperCase()} {s.pips!=null?fmt(s.pips)+' pip':''}</span>
 <small>TP {s.tp} · SL {s.sl}{s.exit!=null?' · Exit '+Number(s.exit.toFixed(2)):''}</small>
 {onFocus&&done(s)&&<button type="button" onClick={()=>onFocus(s)}>Tandai di chart</button>}</div>)}
 {onFocus&&<button type="button" onClick={()=>onFocus(null)}>Hapus penanda uji</button>}
 </>)}</details>
}
