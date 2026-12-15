"use client";
import {goldOnePipStats} from "../lib/golden-result-label.mjs";
import {useEffect,useState} from 'react';
import type {GoldenSignal,GoldenState} from '../lib/golden-types';
import {readGoldenLedger,isGoldenOutcome,goldenCutLabel,GOLDEN_STATUS} from '../lib/golden-display.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';

type Props=Pick<GoldenState,'key'|'source'|'market'|'signals'|'replayReport'|'previousGoldSim'>;
// Isolated, read-only view. Never seed the engine or current metrics from old SIM.
export default function SignalHistory({state}:{state:Props}){
 const [open,setOpen]=useState(false),[date,setDate]=useState(''),[book,setBook]=useState(''),[error,setError]=useState(false);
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
 const label=state.market.id==='XAUUSD'?'SIM Gold · server':'SIM v'+goldenStrategyVersion(state.market.id);
 const books:Record<string,GoldenSignal[]>={LIVE:state.signals,[label]:state.replayReport?.signals??[],...saved};
 if(state.previousGoldSim)books['Arsip server SIM Gold v'+state.previousGoldSim.version]=state.previousGoldSim.signals;
 const selected=books[book]?book:label;
 const rows=open?(books[selected]??[]).filter(s=>!s.reverseAtActivation&&!['active','pending'].includes(s.status)&&(!date||goldenWibDay(s.resolvedAt??s.createdAt)===date)).sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt)):[];
 const closed=rows.filter(isGoldenOutcome),wins=closed.filter(s=>Number(s.r)>0).length;
 const strict=state.market.id==="XAUUSD"?goldOnePipStats(closed):null;
 const [limit,setLimit]=useState(20);
 return <details className="sc-history" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>Riwayat per tanggal · WIB</summary>
 {open&&<><label>Tanggal selesai<input type="date" value={date} onChange={e=>{setDate(e.target.value);setLimit(20)}}/></label>
 <label>Sumber<select value={selected} onChange={e=>{setBook(e.target.value);setLimit(20)}}>{Object.keys(books).map(k=><option key={k}>{k}</option>)}</select></label>
 <p>{wins}/{closed.length} profit · {closed.length?(100*wins/closed.length).toFixed(2)+'%':'—'} · {rows.filter(s=>s.status==='cancelled').length} batal</p>
 {strict&&<p>Profit ≥1 pip {strict.wins}/{strict.closed} ({strict.rate.toFixed(2)}%) · Hampir impas {strict.nearFlat}</p>}
 <small>LIVE dan SIM dihitung terpisah. Versi lama dapat diperiksa di cadangan browser.</small>
 {error&&<p>Sebagian arsip lokal tidak dapat dibaca.</p>}
 {!rows.length&&<p>Tidak ada catatan tersimpan untuk pilihan ini.</p>}
 {rows.slice(0,limit).map(s=><div key={s.id}><b>{s.side.toUpperCase()} {s.timeframe} · {s.status==='cut'?goldenCutLabel(s):GOLDEN_STATUS[s.status]} · {s.entry}{s.version && " · v"+s.version}</b>
 <br/>{new Date((s.resolvedAt??s.createdAt)*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB
 {typeof s.resolution==='string'&&<p>{s.resolution}</p>}</div>)}
 {rows.length>limit&&<button onClick={()=>setLimit(limit+20)}>Tampilkan lainnya</button>}</>}
 </details>;
}
