"use client";
import {goldOnePipStats} from "../lib/golden-result-label.mjs";
import {useEffect,useState} from 'react';
import type {GoldenSignal,GoldenState} from '../lib/golden-types';
import {readGoldenLedger,isGoldenOutcome,goldenCutLabel,GOLDEN_STATUS} from '../lib/golden-display.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';
import {goldHistoryBooks,goldHistoryBookName,goldHistoryStats} from '../lib/gold-shared-history.mjs';

type Props=Pick<GoldenState,'key'|'source'|'market'|'signals'|'replayReport'|'previousGoldSim'|'goldSimArchives'|'goldRecoveryBooks'>;
// Isolated, read-only view. Never seed the engine or current metrics from old SIM.
export default function SignalHistory({state}:{state:Props}){
 const [open,setOpen]=useState(false),[date,setDate]=useState(''),[book,setBook]=useState(''),[error,setError]=useState(false);
 const gold=state.market.id==='XAUUSD';
 const [basis,setBasis]=useState<'filled'|'resolved'>('filled');
 const [saved,setSaved]=useState<Record<string,GoldenSignal[]>>({});
 useEffect(()=>{
  if(!open)return;
  const books:Record<string,GoldenSignal[]>={};
  setError(false);
  try{
   for(const key of Object.keys(localStorage)){
    if(!key.startsWith('azusa:')||!key.endsWith(':sim:'+state.key))continue;
    const version=key.split(':')[1];
    if(!/^\d+(\.\d+){1,3}$/.test(version))continue;
    try{
     const raw=JSON.parse(localStorage.getItem(key)||'null');
     const ledger=readGoldenLedger(raw,{market:state.market.id,source:state.source});
     if(!ledger){setError(true);continue}
     books['Arsip lokal SIM v'+version]=ledger.signals.filter(s=>s.mode==='technical-replay'&&s.version===version);
    }catch{setError(true)}
   }
  }catch{setError(true)}
  setSaved(books);
 },[open,state.key,state.source,state.market.id]);
 const label=gold?'SIM Gold · server':'SIM v'+goldenStrategyVersion(state.market.id);
 const books:Record<string,GoldenSignal[]>={LIVE:state.signals,[label]:state.replayReport?.signals??[],...saved};
 const historyBooks=goldHistoryBooks(state);
 for(const archived of historyBooks)books[goldHistoryBookName(archived)]=archived.signals;
 const timeOf=(s:GoldenSignal)=>gold&&basis==='filled'?s.filledAt:s.resolvedAt??s.createdAt;
 const matchesDate=(s:GoldenSignal)=>Number.isFinite(timeOf(s))&&(!date||goldenWibDay(timeOf(s)!)===date);
 const automatic=gold&&date?(historyBooks.find(b=>b.kind==='audit'&&b.signals.some(matchesDate))??
   (!books[label].some(matchesDate)?historyBooks.find(b=>b.signals.some(matchesDate)):undefined)):undefined;
 const selected=books[book]?book:automatic?goldHistoryBookName(automatic):label;
 const selectedRows=books[selected]??[];
 const eligible=selectedRows.filter(s=>!s.reverseAtActivation&&matchesDate(s));
 const rows=open?eligible.filter(s=>!['active','pending'].includes(s.status)).sort((a,b)=>(timeOf(b)??0)-(timeOf(a)??0)):[];
 const closed=rows.filter(isGoldenOutcome),wins=closed.filter(s=>Number(s.r)>0).length;
 const stats=goldHistoryStats(eligible);
 const strict=gold?goldOnePipStats(closed):null;
 const archiveSelected=historyBooks.find(b=>goldHistoryBookName(b)===selected);
 const [limit,setLimit]=useState(20);
 return <details className="sc-history" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>Riwayat per tanggal · WIB</summary>
 {open&&<>{gold&&<label>Dasar tanggal<select value={basis} onChange={e=>{setBasis(e.target.value as 'filled'|'resolved');setLimit(20)}}><option value="filled">Tanggal aktivasi · WIB</option><option value="resolved">Tanggal selesai · WIB</option></select></label>}
 <label>{gold&&basis==='filled'?'Tanggal aktivasi':'Tanggal selesai'}<input type="date" value={date} onChange={e=>{setDate(e.target.value);if(gold)setBook('');setLimit(20)}}/></label>
 <label>Sumber<select value={selected} onChange={e=>{setBook(e.target.value);setLimit(20)}}>{Object.keys(books).map(k=><option key={k}>{k}</option>)}</select></label>
 {gold?<p>{stats.fills} terisi · {stats.closed} selesai · {stats.unresolved} belum lengkap · {stats.wins}/{stats.closed} profit · WR {stats.winRate===null?'—':stats.winRate.toFixed(2)+'%'}</p>:<p>{wins}/{closed.length} profit · {closed.length?(100*wins/closed.length).toFixed(2)+'%':'—'} · {rows.filter(s=>s.status==='cancelled').length} batal</p>}
 {archiveSelected&&<p><b>{archiveSelected.kind==='audit'?'Audit pemulihan candle asli':archiveSelected.kind==='diagnostic'?'Ekspor diagnostik asli':'Arsip snapshot server'} · v{archiveSelected.version}</b> · {new Date(archiveSelected.asOf*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB. Catatan SIM, bukan transaksi LIVE.</p>}
 {strict&&<p>Profit ≥1 pip {strict.wins}/{strict.closed} ({strict.rate.toFixed(2)}%) · Hampir impas {strict.nearFlat}</p>}
 <small>{gold?'Sumber arsip dipilih otomatis bila tersedia untuk tanggal yang dipilih. Statistik masing-masing sumber/versi terpisah. Data belum lengkap tidak dihitung sebagai TP atau SL.':'LIVE dan SIM dihitung terpisah. Versi lama dapat diperiksa di cadangan browser.'}</small>
 {error&&<p>Sebagian arsip lokal tidak dapat dibaca.</p>}
 {!rows.length&&<p>Tidak ada catatan tersimpan untuk pilihan ini.</p>}
 {rows.slice(0,limit).map(s=><div key={s.id}><b>{s.side.toUpperCase()} {s.timeframe} · {s.status==='cut'?goldenCutLabel(s):GOLDEN_STATUS[s.status]} · {s.entry}{s.version && " · v"+s.version}</b>
 <br/>{gold&&basis==='filled'?'Aktivasi: ':''}{new Date((timeOf(s)??s.createdAt)*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB
 {typeof s.resolution==='string'&&<p>{s.resolution}</p>}</div>)}
 {rows.length>limit&&<button onClick={()=>setLimit(limit+20)}>Tampilkan lainnya</button>}</>}
 </details>;
}
