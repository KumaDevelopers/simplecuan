"use client";
import {chartTotals} from '../lib/day21.mjs';
import {useState} from 'react';
import type {GoldenState} from '../lib/golden-types';
import {goldenCutLabel,GOLDEN_STATUS} from '../lib/golden-display.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {combinedRows,reviewedRows} from '../lib/golden-combined.mjs';
import {summarizeGoldenSignals} from '../lib/golden-engine.mjs';

type Props=Pick<GoldenState,'market'|'signals'|'replayReport'|'previousGoldSim'|'goldSimArchives'|'goldRecoveryBooks'>;
export default function SignalHistory({state}:{state:Props}){
 const [open,setOpen]=useState(false),[date,setDate]=useState(''),[limit,setLimit]=useState(20);
 const [raw,setRaw]=useState(false);
 const [basis,setBasis]=useState<'createdAt'|'filledAt'|'resolvedAt'>('resolvedAt');
 const rows=(open?(raw?combinedRows(state):reviewedRows(state)):[]).filter(s=>Number.isFinite(s[basis])&&(!date||goldenWibDay(s[basis]!)===date))
   .sort((a,b)=>Number(b[basis])-Number(a[basis]));
 const net=chartTotals(rows,state.market);
 const stats=summarizeGoldenSignals(rows,'combined');
 const clock=(t:number)=>new Date(t*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'});
 return <details className="sc-history" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>Riwayat per tanggal · WIB</summary>
 {open&&<>
 {<label><input style={{minWidth:0}} type="checkbox" checked={raw} onChange={e=>{setRaw(e.target.checked);setLimit(20)}}/> Lihat LIVE asli tanpa hitung ulang</label>}
 <label>Dasar tanggal<select value={basis} onChange={e=>{setBasis(e.target.value as typeof basis);setLimit(20)}}>
 <option value="createdAt">Tanggal rilis</option><option value="filledAt">Tanggal aktivasi</option><option value="resolvedAt">Tanggal selesai</option></select></label>
 <label>Tanggal<input type="date" value={date} onChange={e=>{setDate(e.target.value);setLimit(20)}}/></label>
 <p>{rows.length} sinyal · {Number(stats.takeProfits)} TP · {Number(stats.stopLosses)} SL · {Number(stats.cutProfits)} cut profit · {Number(stats.cutLosses)} cut loss · {Number(stats.cancelled)+Number(stats.expired)} cancel · {net.wins}/{net.n} menang · WR {net.wr==null?'—':net.wr+'%'} · Profit +{net.profit} pip · Rugi {net.loss} pip · Neto {net.net} pip</p>
 {rows.some(s=>Object.hasOwn(s,"adjusted21"))&&<small>SIM 21 Des 2026 WIB dihitung ulang sesuai versi masing-masing pair.</small>}
 <small>Gabungan observasi virtual dan simulasi. Sinyal ganda dihitung sekali. Hasil belum lengkap tidak masuk winrate.</small>
 {!rows.length&&<p>Tidak ada catatan untuk pilihan ini.</p>}
 {rows.slice(0,limit).map(s=><div key={s.id}><b>{s.side.toUpperCase()} {s.timeframe} · {s.status==='cut'?goldenCutLabel(s):GOLDEN_STATUS[s.status]} · {s.liveReview?'LIVE · Hitung ulang':s.mode==='technical-replay'?'Simulasi':'Observasi'}</b>
 <br/>Rilis {clock(s.createdAt)} WIB · v{s.version} · Entry {s.entry} · TP {s.tp} · SL {s.sl}
 {s.resolvedAt&&<small> · Selesai {clock(s.resolvedAt)} WIB</small>}
 {typeof s.resolution==='string'&&<p>{s.resolution}</p>}</div>)}
 {rows.length>limit&&<button onClick={()=>setLimit(limit+20)}>Tampilkan lainnya</button>}</>}
 </details>;
}
