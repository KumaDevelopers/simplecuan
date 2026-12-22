"use client";
import {useEffect,useState} from 'react';
import {day,done,decimal,totals,resultName} from '../lib/market-policy.mjs';
type Order={id:string;market:string;engine:string;version?:string;mode?:string;side:string;createdAt:number;resolvedAt?:number|null;status:string;pips?:number|null};
type Report={end:number;partial:boolean;models:{model:string;rows:Order[]}[]};
const model='4.6.55';
const stamp=(n:number)=>new Date(n*1000).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'});
const date='2026-12-22';
export default function Forex22({actual,pair,at}:{actual:Order[];pair:string;at:number}){
 const [sim,setSim]=useState(true);
 const [report,setReport]=useState<Report>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 const [settled,setSettled]=useState(false);
 const slot=Math.min(Math.floor(at/3600),Date.parse('2026-12-23T00:00:00+07:00')/3600000);
 useEffect(()=>{
  const ctrl=new AbortController();
  fail(false);
  fetch('/api/market?fx22=1',{signal:ctrl.signal,cache:'no-store'})
   .then(async r=>{
    if(!r.ok)throw Error();
    const data:Report=await r.json();
    if(!data.models?.some(m=>m.model==='4.6.55')||!data.end)throw Error();
    if(!ctrl.signal.aborted)setReport(data);
   }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
  return ()=>ctrl.abort();
 },[attempt,slot]);
 const live=actual.filter(s=>s.engine==='Premium'&&s.mode==='live'&&day((settled?s.resolvedAt:s.createdAt)??0)===date);
 const rows=(sim?report?.models.find(m=>m.model===model)?.rows??[]:live).filter(s=>!pair||s.market===pair);
 const t=totals(rows);
 const active=rows.filter(s=>s.status==='active'||s.status==='pending').length;
 return <section className="sm-months" aria-label="Perbandingan Forex 22 Desember">
  <strong>Forex · 22 Desember 2026 WIB · {pair||'Semua pair'}</strong>
  <div className="sm-filters">
   <button type="button" aria-pressed={!sim} onClick={()=>setSim(false)}>LIVE Asli</button>
   <button type="button" aria-pressed={sim} onClick={()=>setSim(true)}>SIM 4.6.55</button>
   {!sim&&<select aria-label="Dasar tanggal LIVE" value={settled?'exit':'release'} onChange={e=>setSettled(e.target.value==='exit')}>
    <option value="release">Tanggal rilis</option><option value="exit">Tanggal selesai</option>
   </select>}
  </div>
  {sim&&failed&&<p role="alert">Pembaruan SIM gagal. {report?'Hasil terakhir tetap ditampilkan.':''} <button onClick={()=>retry(n=>n+1)}>Coba lagi</button></p>}
  {sim&&!report?(!failed&&<p role="status">Menghitung ulang sembilan pair…</p>):<>
   <p>{sim?'SIM 4.6.55 · Rilis 22 Des, tanpa posisi bawaan. Candle sampai '+stamp(report!.end)+' WIB.':'LIVE asli · '+(settled?'Selesai 22 Des, termasuk posisi bawaan.':'Rilis 22 Des, termasuk hasil yang selesai kemudian.')}</p>
   {sim&&<small>H1 GBPJPY pukul 05.00 tidak lengkap. Setup yang memerlukan jam itu dilewati. {report?.partial&&<>Data berikutnya belum lengkap. <button onClick={()=>retry(n=>n+1)}>Coba lagi</button></>}</small>}
   <div className="sm-stats" aria-live="polite">
    <span><small>{!sim&&settled?'Sinyal selesai':'Sinyal dirilis'}</small><b>{rows.length}</b></span>
    <span><small>TP</small><b>{t.tp}</b></span>
    <span><small>SL</small><b>{t.sl}</b></span>
    <span><small>Cut profit</small><b>{t.cp}</b></span>
    <span><small>Cut loss</small><b>{t.cl}</b></span>
    <span><small>Menang / selesai</small><b>{rows.filter(s=>done(s)&&(s.pips??0)>0).length}/{t.n}</b></span>
    <span><small>Winrate</small><b>{t.n?t.wr+'%':'—'}</b></span>
    <span><small>{sim?'Bruto':'Neto tercatat'}</small><b>{t.n?t.net+' pip':'—'}</b></span>
    {sim&&<span><small>Neto simulasi (biaya 3 pip per posisi selesai)</small><b>{t.n?decimal(t.net-3*t.n)+' pip':'—'}</b></span>}
    <span><small>Aktif / pending</small><b>{active}</b></span>
    <span><small>Kedaluwarsa</small><b>{rows.filter(s=>s.status==='expired').length}</b></span>
   </div>
   {sim&&<small>Simulasi historis. Winrate dihitung dari posisi selesai. Order aktif atau pending hanya menunjukkan keadaan pada batas waktu SIM.</small>}
   <div style={{overflowX:'auto'}}><table>
    <thead><tr>{['Pair','Sinyal','TP','SL','Cut profit','Cut loss','WR','Pip'].map(x=><th key={x}>{x}</th>)}</tr></thead>
    <tbody>{Array.from(new Set(rows.map(s=>s.market))).sort().map(id=>{
     const list=rows.filter(s=>s.market===id),u=totals(list);
     return <tr key={id}><td>{id}</td><td data-name="Sinyal">{list.length}</td><td data-name="TP">{u.tp}</td><td data-name="SL">{u.sl}</td><td data-name="Cut profit">{u.cp}</td><td data-name="Cut loss">{u.cl}</td><td data-name="WR">{u.n?u.wr+'%':'—'}</td><td data-name="Pip">{u.n?u.net:'—'}</td></tr>
    })}</tbody>
   </table></div>
   {rows.length?<details><summary>Rincian {rows.length} order · WIB</summary>
    {rows.map(s=><p key={s.id}>{s.market} · {s.side.toUpperCase()} · {s.version} · {stamp(s.createdAt)} → {s.resolvedAt?stamp(s.resolvedAt):'—'} · {done(s)?resultName(s):s.status} {s.pips!=null?s.pips+' pip':''}</p>)}
   </details>:<p>Tidak ada order tersimpan untuk pilihan ini.</p>}
  </>}
 </section>;
}
