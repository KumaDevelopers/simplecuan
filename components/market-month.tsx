"use client";
import {useState} from 'react';
import {byId} from '../lib/instruments.mjs';
import {day} from '../lib/market-policy.mjs';
import {monthlyPerformance,rollup} from '../lib/monthly-performance.mjs';
import {archive,pct} from './dec-results';
import './market-month.css';
type Part={market:string,n:number,wins:number,tp:number,sl:number,cp:number,cl:number,net:number};
const group=(x:Part)=>x.market==='XAUUSD'?'Gold':byId[x.market]?.category==='Forex'?'Forex':'Kripto';
export default function MarketMonth({rows,history,at,ready}:{rows:unknown[],history:unknown[],at:number,ready:boolean}){
 const [chosen,set]=useState(day(at).startsWith('2026-12')?'archive':''),[tab,filter]=useState('Semua'),[expanded,expand]=useState(false);
 const current=day(at).slice(0,7),sample=chosen==='archive',month=chosen||current;
 const months:string[]=[];
 for(let d=new Date(current+'-01T00:00:00Z');d.getTime()>=Date.UTC(2026,11,1);d.setUTCMonth(d.getUTCMonth()-1))months.push(d.toISOString().slice(0,7));
 const all:Part[]=sample?archive:monthlyPerformance(rows,history,month,at);
 const list=all.filter(x=>tab==='Semua'||group(x)===tab);
 const total=rollup(list);
 return <div className="az-month" aria-label="Kinerja bulanan">
 <div className="am-top"><strong>Kinerja bulanan</strong>
 <select aria-label="Periode kinerja" value={month} onChange={e=>{set(e.target.value===current?'':e.target.value);expand(false)}}>
 {months.map(m=><option key={m} value={m}>{new Date(m+'-01T00:00:00Z').toLocaleDateString('id-ID',{month:'long',year:'numeric'})} · LIVE + SIM</option>)}
 <option value="archive">Des 2026 · Arsip + SIM</option></select></div>
 <div className="am-tabs">{['Semua','Gold','Kripto','Forex'].map(t=><button type="button" aria-pressed={t===tab} key={t} onClick={()=>{filter(t);expand(false)}}>{t}</button>)}</div>
 {sample?<p>1–30 Des 2026 · Arsip Gold, simulasi kripto dan riwayat Forex sebelum swing. Data parsial hingga 12.29 WIB.</p>:<p>LIVE + SIM · Waktu selesai WIB</p>}
 {ready||sample?<><div className="am-score" aria-live="polite"><b>{pct(total.wr)}</b><span>{total.wins} menang / {total.n} selesai<br/>Target gabungan 65%</span></div>
 <div className="am-track"><i style={{width:(total.wr??0)+'%'}}/></div>
 <div className="am-row am-head">{['Market','Selesai','Winrate','TP','SL','CP','CL','Neto (pip)'].map(v=><span key={v}>{v}</span>)}</div>
 {list.slice(0,expanded?list.length:3).map(x=>{
 const wr=x.n?100*x.wins/x.n:null;
 return <div key={x.market} className="am-row"><strong>{x.market}</strong><span>{x.n}<em> selesai</em></span><b data-pass={wr!=null&&wr>=65}>{pct(wr)}</b>
 {(['tp','sl','cp','cl'] as const).map(k=><span key={k}><em>{k.toUpperCase()} </em>{x[k]}</span>)}
 <span>{x.n?(x.net>0?'+':'')+x.net.toLocaleString('id-ID'):'—'}<em> pip</em></span></div>})}
 {list.length>3&&<button type="button" className="am-more" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'Tampilkan lebih sedikit':'Lihat semua market ('+list.length+')'} <span aria-hidden="true">{expanded?'⌃':'⌄'}</span></button>}
 </>:<p>Statistik belum tersedia. Periksa pemuatan arsip.</p>}
 </div>
}
