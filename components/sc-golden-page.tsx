"use client";
import {useFxMarket} from './use-fx-market';
import {marketRows} from '../lib/fx-market.mjs';
import EntryReview from "./entry-review";
import "./free-signals.css";
import {reviewBoard,reviewVersion} from "../lib/live-review.mjs";
import {useEffect,useState,useMemo,useRef} from 'react';
import {Download,Sparkles,RefreshCw,ShieldCheck,Clock3} from 'lucide-react';
import {SignalCard} from './golden-panels';
import {startBoardPolling} from '../lib/market-polling.mjs';
import {markets,byId} from '../lib/instruments.mjs';
import {day,open,done,pip,decimal,publicActive,activationTime,publicResult,resultName} from '../lib/market-policy.mjs';
import type {GoldenSignal} from '../lib/golden-types';
type Row=GoldenSignal & {market:string;engine:string;pips:number|null;cancelledAt?:number|null;afterTP?:boolean|null};
import {counters,combineStats,eventDay,inRange,periodRange,movePeriod,marketPeriodRows,marketPeriodGroups,isCancel} from '../lib/market-history.mjs';
type Feed={live23?:Row[];adjusted21?:boolean;adjusted21Pairs?:string[];pending21?:boolean;engines?:Record<string,string|null>;forexArchive?:{count:number;pairs:number};cutoff?:string;historyVersion?:string|null;rows:Row[];at:number;net?:number;remaining?:number;day?:string;blocked?:string[];
 backfill?:{start:number;end:number;done:boolean;checked:number;total:number;pairs:Record<string,{ok?:boolean;partial?:boolean;archived?:boolean;error?:string}>};
 gates?:Record<string,{n:number;wr:number|null;days:{date:string;wr:number}[]}>;diagnostics?:Record<string,{reason?:string;error?:string}>};
const format=(stamp:number)=>new Date(stamp*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'});
const names:Record<string,string>={pending:'Pending',active:'Aktif',sl:'SL',tp:'TP',expired:'Kedaluwarsa',cancelled:'Cancel',unresolved:'Data terputus'};
const frames:Record<string,string>={'5m':'M5','15m':'M15','30m':'M30','1h':'H1','4h':'H4','1d':'D1','1w':'W1'};
export function useBoard(enabled=true,url='/api/market'){
 const [feed,set]=useState<Feed>(),[error,fail]=useState(false);
 const polling=useRef<ReturnType<typeof startBoardPolling>|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  const poll=startBoardPolling({url,onData:(data:Feed)=>set(data),onError:(failed:boolean)=>fail(failed)});
  polling.current=poll;
  return ()=>{poll.stop();polling.current=null};
 },[enabled,url]);
 return {feed,error,refresh:()=>polling.current?.refresh()};
}
function Card({s,free=false}:{s:Row;free?:boolean}){
 const fmt=(n:number)=>n.toFixed(byId[s.market].precision);
 const distance=(v:number)=>decimal(Math.abs(v-s.entry)/pip(s.market));
 const tone=s.status==='pending'?'pending':s.status==='active'?'active':done(s)?(s.pips??s.r??0)>0?'win':(s.pips??s.r??0)<0?'loss':'flat':'flat';
 return <article className="sm-card" data-tone={tone}>
 <div className="sm-line sm-meta"><span>{s.liveReview?'LIVE · Hitung ulang':s.mode==='technical-replay'?'SIM':'LIVE'} · {s.engine} {s.version&&'v'+s.version}</span><a href={'/chart?signals&symbol='+s.market+'&tf='+s.timeframe}>Chart ↗</a></div>
 <div className="sm-line"><b>{s.market} · <span className={'sm-'+s.side}>{s.side.toUpperCase()}{s.orderType==="stop"?" STOP":""}</span> {frames[s.timeframe]}</b><strong>{done(s)?resultName(s):names[s.status]}</strong></div>
 {s.liveReview&&<small>Asli v{s.liveReview.version} · {s.liveReview.status.toUpperCase()} · {s.liveReview.pips} pip</small>}
 <small>Konfluensi {s.orderType==="stop"?Math.round(s.score):s.score}/100 · {s.mode==='technical-replay'?'Simulasi OHLC':'Observasi virtual'}</small>
 <div className="sm-levels">{([['Entry',s.entry],['TP',s.tp],['SL',s.sl]] as const).map(([k,v])=><span key={k}><small>{k}</small><b>{fmt(v)}</b>{k!=='Entry'&&<small>{distance(v)} pip</small>}</span>)}</div>
 <small>{free?'Aktif':'Rilis'} {format(free?activationTime(s):s.createdAt)} WIB</small>
 {s.status==='pending'&&<small>{s.orderType==="stop"?"Stop":"Limit"} {s.validFrom?format(s.validFrom)+' – ':''}{format(s.expiresAt)} WIB</small>}
 {s.trailingStop&&<small>SL berjalan {fmt(s.trailingStop.price)}</small>}
 {s.status==='unresolved'&&s.resolvedAt&&<small>Data belum lengkap pada {format(s.resolvedAt)} WIB. Hasil belum dihitung.</small>}
 {isCancel(s)&&!s.resolvedAt&&(s.cancelledAt!=null?<small>Batal {format(s.cancelledAt)} WIB</small>:<small>Waktu batal tidak tercatat · dikelompokkan berdasarkan tanggal rilis.</small>)}
 {s.status!=='unresolved'&&s.resolvedAt&&<small>{isCancel(s)?'Batal':'Selesai'} {format(s.resolvedAt)} WIB {s.pips!=null&&<b>{s.pips>0?'+':''}{s.pips} pip</b>}</small>}
 </article>;
}
const clock=(t:number)=>new Date(t*1000).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).replace('.',':');
const signed=(n:number)=>(n>0?'+':'')+decimal(n).toLocaleString('id-ID',{maximumFractionDigits:1});
const quote=(s:Row,n:number)=>n.toFixed(byId[s.market]?.precision??2);
function MarketRadar(){
 return <div aria-hidden="true" className="fs-radar">
  <div className="fs-disc"><i/><i/><i/><i/><i/><i/></div>
  <div className="fs-bars">{[24,32,26,48,38,55,44,65,58,78,68,83,75,95,82,90,74].map((y,i)=><i key={i} style={{bottom:y+'%',height:(i%3*5+13)+'px'}}/>)}</div>
 </div>;
}
function FreePosition({s}:{s:Row}){
 return <div className="fs-position">
  <div className="fs-instrument"><strong>{s.market}</strong><span>{s.mode==='technical-replay'?'SIM · Simulasi OHLC':'LIVE'}</span><b data-side={s.side}>{s.side==='buy'?'↗ BUY':'↘ SELL'}{s.orderType==='stop'?' STOP':s.orderType==='limit'?' LIMIT':''}</b><span>{frames[s.timeframe]}</span></div>
  <div className="fs-quotes">{([['Entry',s.entry],['Take profit',s.tp],['Stop loss',s.sl]] as const).map(([label,value])=><div key={label}><span>{label}</span><strong>{quote(s,value)}</strong>{label!=='Entry'&&<small>{decimal(Math.abs(value-s.entry)/pip(s.market))} pip</small>}</div>)}</div>
  <div className="fs-foot"><span>Aktif {format(activationTime(s))} WIB{s.trailingStop?' · SL berjalan '+quote(s,s.trailingStop.price):''}</span><a href={'/chart?signals&symbol='+s.market+'&tf='+s.timeframe}>Buka chart ↗</a></div>
 </div>;
}
function FreeOutcome({s}:{s:Row}){
 const p=s.pips??0;
 return <details className="fs-outcome">
  <summary><strong>{s.market}</strong><span className="fs-order">{s.mode==='technical-replay'?'SIM':'LIVE'} · {s.side.toUpperCase()} · {frames[s.timeframe]}</span><time>{clock(s.resolvedAt!)} WIB</time><b data-gain={Math.sign(p)}>{resultName(s)}</b><strong data-gain={Math.sign(p)}>{signed(p)} pip</strong><i aria-hidden="true"/></summary>
  <div><span>Entry <b>{quote(s,s.entry)}</b></span><span>TP <b>{quote(s,s.tp)}</b></span><span>SL <b>{quote(s,s.sl)}</b></span>{s.exit!=null&&<span>Exit <b>{quote(s,s.exit)}</b></span>}<span>Aktif {format(activationTime(s))} WIB</span><a href={'/chart?signals&symbol='+s.market+'&tf='+s.timeframe}>Buka chart ↗</a></div>
 </details>;
}
export function PublicFeed(){
 const {feed,error,refresh}=useBoard(true,'/api/signals');
 const active=error?[]:feed?.rows.filter(publicActive)??[];
 const results=feed?.rows.filter(s=>publicResult(s)&&s.resolvedAt!=null&&day(s.resolvedAt)===feed?.day)??[];
 const wins=results.filter(s=>(s.pips??s.r??0)>0).length;
 const net=feed?feed.net??0:0;
 const date=feed?.day?new Date(feed.day+'T00:00:00+07:00').toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',year:'numeric'}):'';
 const stats=[['Neto hari ini',feed?signed(net):'—'],['Selesai',feed?results.length:'—'],['Profit / rugi',feed?wins+' / '+results.filter(s=>(s.pips??s.r??0)<0).length:'—'],['Winrate',results.length?Math.round(wins*100/results.length)+'%':'—']] as const;
 return <section id="sinyal" className="fs-board" aria-label="Sinyal gratis">
  <div className="fs-head"><div><p>Signal Market</p><h2>Sinyal gratis</h2></div>
   <div className="fs-tools"><span>{date}</span><button type="button" aria-label="Perbarui sinyal" title="Perbarui sinyal" onClick={refresh}><RefreshCw size={17}/></button></div>
  </div>
  <div className="fs-box">
   <div className="fs-stage" data-state={error?'error':active.length?'active':'idle'}>
    {!active.length&&!error&&<MarketRadar/>}
    <div className="fs-copy">
     <div className="fs-status"><b><i/>{error?'Tertunda':!feed?'Memuat':active.length?'Sinyal aktif':'Menunggu sinyal'}</b>{!!feed?.at&&<span>Diperbarui {clock(feed.at)} WIB</span>}</div>
     {error?<div role="alert"><h3>Data belum diperbarui</h3><p>Koneksi ke sumber data tertunda. Sistem akan mencoba kembali secara otomatis.</p></div>:active.length?active.map(s=><FreePosition key={s.id} s={s}/>):<div><h3>{feed?.remaining===0?'Target 50 pip tercapai':feed?'Belum ada sinyal aktif':'Memuat sinyal…'}</h3><p>{feed?.remaining===0?'Sinyal gratis dilanjutkan besok mulai 00.00 WIB.':feed?'Sinyal akan muncul apabila sudah terkonfirmasi oleh sistem kami.':'Mengambil data terbaru dari Signal Market.'}</p></div>}
    </div>
   </div>
   <div className="fs-stats">{stats.map(([label,value],i)=><div key={label}><span>{label}</span><strong data-gain={i===0?Math.sign(net):0}>{value}{i===0&&feed&&<small> pip</small>}</strong></div>)}</div>
  </div>
  {results.length>0&&<div className="fs-history"><h3>Hasil hari ini</h3>{results.map(s=><FreeOutcome key={s.id} s={s}/>)}</div>}
 </section>;
}
type Basis='createdAt'|'resolvedAt'|'filledAt';
type Period='all'|'day'|'week'|'month';
type Summary=ReturnType<typeof counters>&{date:string;basis:Basis;market:string;timeframe:string};
const periods={all:'Semua',day:'Harian',week:'Mingguan',month:'Bulanan'};
const monthName=(m:string)=>new Date(m+'-01T00:00:00Z').toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'});
const dateName=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function useHistory(version?:string|null){
 const [archive,set]=useState<{version:string;rows:Summary[]}>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 useEffect(()=>{
  if(!version)return;
  const controller=new AbortController();
  fail(false);
  fetch('/api/market?history='+encodeURIComponent(version),{signal:controller.signal,cache:'no-store'})
   .then(async res=>{
    if(!res.ok)throw Error();
    const data=await res.json();
    if(!Array.isArray(data.rows)||data.version!==version)throw Error();
    if(!controller.signal.aborted)set(data);
   }).catch(()=>{if(!controller.signal.aborted)fail(true)});
  return ()=>controller.abort();
 },[version,attempt]);
 return {history:version&&archive?.version===version?archive.rows:[],ready:!version||archive?.version===version,failed,retry:()=>retry(n=>n+1)};
}
function Results({feed,pair,side=false,base,source='',snapshot,forexOnly=false}:{forexOnly?:boolean;feed:Feed;pair:string;side?:boolean;base?:Row[];source?:string;snapshot?:ReturnType<typeof useFxMarket>['snapshot']}){
 const [date,setDate]=useState(''),[tf,frame]=useState(''),[basis,setBasis]=useState<Basis>('resolvedAt');
 const [period,choose]=useState<Period>('all'),[chosen,select]=useState<number|null>(null),[limit,more]=useState(12);
 const {history,ready,failed,retry}=useHistory(feed.historyVersion);
 const today=day(feed.at),anchor=date||today,range=periodRange(period,anchor);
 // Semua periode has no date constraint, including unfilled cancellations.
 const dateBasis=period==='all'?'resolvedAt':basis;
 const matches=(s:{market:string;timeframe:string})=>(!pair||s.market===pair)&&(!tf||tf===s.timeframe);
 const detail:Row[]=base?marketRows(base,snapshot,source,dateBasis):feed.rows;
 const recent=detail.filter(s=>matches(s)&&(!forexOnly||byId[s.market]?.category==='Forex'));
 const old=history.filter(s=>s.basis===dateBasis&&matches(s));
 const rows=marketPeriodRows(recent,dateBasis,range,feed.at)
 .sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const archived=combineStats(old.filter(s=>inRange(s.date,range)));
 const t=combineStats([archived,counters(rows)]),groups=marketPeriodGroups(rows);
 const tab=chosen??Math.max(0,groups.findIndex(g=>g.length>0));
 const gate=feed.gates?.[pair],info=feed.diagnostics?.[pair];
 const audited=rows.filter(s=>typeof s.afterTP==='boolean');
 const later=(status:string)=>{const list=audited.filter(s=>s.status===status);return list.length?list.filter(s=>s.afterTP).length+'/'+list.length:'—'};
 const hasOld=archived.n+archived.cancel+archived.missing>0;
 const oldOnly=hasOld&&!rows.length;
 const months=useMemo(()=>{
  const byMonth=new Map<string,{items:Row[];parts:Summary[]}>();
  function bucket(m:string){
   if(!byMonth.has(m))byMonth.set(m,{items:[],parts:[]});
   return byMonth.get(m)!;
  }
  for(const s of recent){
   const d=eventDay(s,dateBasis,feed.at);
   if(d)bucket(d.slice(0,7)).items.push(s);
  }
  for(const s of old)bucket(s.date.slice(0,7)).parts.push(s);
  return [...byMonth.keys()].sort().reverse().map(m=>{
   const {items,parts}=byMonth.get(m)!;
   return {m,...combineStats([counters(items),...parts])};
  });
 },[detail,history,dateBasis,pair,tf,feed.at]);
 function change(mode:Period,value=''){
  choose(mode);setDate(value);more(12);
 }
 const title=period==='all'?'Semua periode':period==='month'?monthName(anchor.slice(0,7)):period==='week'?dateName(range[0])+' – '+dateName(range[1]):dateName(anchor);
 return <>
 <div className="sm-filters"><select aria-label="Timeframe" value={tf} onChange={e=>{frame(e.target.value);more(12)}}><option value="">Semua TF</option>{Object.entries(frames).filter(([k])=>k!=='5m'||!side).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select aria-label="Dasar tanggal" value={dateBasis} disabled={period==='all'} onChange={e=>{setBasis(e.target.value as Basis);more(12)}}><option value="resolvedAt">Tanggal selesai / aktif sekarang</option><option value="createdAt">Tanggal rilis</option><option value="filledAt">Tanggal aktivasi</option></select></div>
 <div className="sm-filters" role="group" aria-label="Periode">{(Object.keys(periods) as Period[]).map(key=><button key={key} aria-pressed={period===key} onClick={()=>change(key)}>{periods[key]}</button>)}<button aria-pressed={period==='day'&&basis==='resolvedAt'&&date===day(feed.at-86400)} onClick={()=>{setBasis('resolvedAt');change('day',day(feed.at-86400))}}>Kemarin</button></div>
 {period!=='all'&&<div className="sm-filters">
 <button aria-label="Periode sebelumnya" onClick={()=>change(period,movePeriod(period,anchor,-1))}>‹</button>
 {period==='month'?<input aria-label="Bulan WIB" type="month" value={anchor.slice(0,7)} max={today.slice(0,7)} onChange={e=>change(period,e.target.value?e.target.value+'-01':'')}/>:
 <input aria-label={period==='week'?'Pilih tanggal dalam minggu':'Tanggal WIB'} type="date" value={anchor} max={today} onChange={e=>change(period,e.target.value)}/>}
 <button aria-label="Periode berikutnya" disabled={range[1]>=today} onClick={()=>change(period,movePeriod(period,anchor,1))}>›</button>
 <button onClick={()=>change(period)}>{period==='day'?'Hari ini':period==='week'?'Minggu ini':'Bulan ini'}</button>
 </div>}
 <b aria-live="polite">{title} · WIB</b>
 <small>{dateBasis==='resolvedAt'?'Selesai dan Cancel mengikuti waktu hasil. Aktif dan Pending yang masih berjalan dikelompokkan pada hari pembaruan terakhir, termasuk order dari hari sebelumnya. Cancel tanpa waktu batal memakai tanggal rilis.':dateBasis==='createdAt'?'Semua status mengikuti tanggal rilis, dengan status terbaru.':'Hanya sinyal dengan waktu aktivasi tercatat. Pending dan Cancel tanpa fill dapat dilihat melalui tanggal rilis atau selesai.'}</small>
 {!ready?failed?<div role="alert">Arsip belum termuat. <button onClick={retry}>Coba lagi</button></div>:<small>Memuat statistik arsip…</small>:<>
 <div className="sm-stats">{Object.entries({'Profit':t.profit+' pip','Rugi total':t.loss+' pip','SL':t.slPips+' pip','Neto':t.net+' pip','Jumlah TP':t.tp,'Jumlah SL':t.sl,'Cut profit':t.cp,'Cut loss':t.cl,'Selesai':t.n,'Menang':t.wins,'Cancel':t.cancel,'Data terputus':t.missing}).map(([k,v])=><span key={k}><small>{k}</small><b>{v}</b></span>)}</div>
 {rows.some(s=>s.engine==='Golden')&&<details className="sm-months"><summary>Evaluasi exit · 60 menit</summary>
 <p>Missed TP setelah cut profit {later('cut')} · SL Recovery {later('sl')}</p>
 <small>Jumlah posisi yang menyentuh TP awal dalam 12 candle M5 lengkap setelah keluar, dari total posisi yang bisa diperiksa. Hasil yang tercatat tetap sama. Tanda — berarti data belum cukup.</small>
 </details>}
 {t.n>0&&<small>Rata-rata neto {(t.net/t.n).toFixed(2)} pip per posisi · Profit factor {t.loss<0?(t.profit/Math.abs(t.loss)).toFixed(2):'—'}</small>}
 <small>Winrate dihitung dari posisi selesai dengan pip positif. Posisi impas masuk jumlah selesai.</small>
 {period==='day'&&!hasOld&&t.n>0&&<section className="sm-months">
 <strong>Hasil per pair · {title} WIB</strong>
 {rows.some(s=>s.engine==='Premium'&&done(s))&&<details>
 <summary>Forex per versi · {basis==='resolvedAt'?'Tanggal selesai':basis==='createdAt'?'Tanggal rilis':'Tanggal masuk'}</summary>
 {Array.from(new Set(rows.filter(s=>s.engine==='Premium'&&done(s)).map(s=>(s.mode==='technical-replay'?'SIM':'LIVE')+' · '+(s.version||'versi tidak tercatat')))).sort().map(key=>{
  const group=rows.filter(s=>s.engine==='Premium'&&done(s)&&((s.mode==='technical-replay'?'SIM':'LIVE')+' · '+(s.version||'versi tidak tercatat'))===key);
  const u=combineStats([counters(group)]);
  return <details key={key}><summary>{key} · {u.wins}/{u.n} menang · {u.wr??'—'}% · {u.net} pip</summary>
  {group.map(s=><p key={s.id}>{s.market} · {s.side.toUpperCase()} · Rilis {format(s.createdAt)} WIB · Selesai {s.resolvedAt?format(s.resolvedAt):'—'} WIB · {resultName(s)} · {s.pips} pip</p>)}</details>;
 })}
 </details>}
 {Array.from(new Set(rows.filter(done).map(s=>s.market))).sort().map(m=>{
 const list=rows.filter(s=>s.market===m&&done(s)&&Number.isFinite(s.pips));
 const u=combineStats([counters(list)]);
 const losses=list.filter(s=>(s.pips??0)<0).length;
 if(!u.n)return null;
 return <div key={m} className="sm-stats">
 <span><small>{m} · {u.wins}/{u.n} menang</small><b>{u.wr}%</b></span>
 <span><small>TP / SL</small><b>{u.tp} / {u.sl}</b></span>
 <span><small>Cut profit / Cut loss</small><b>{u.cp} / {u.cl}</b></span>
 <span><small>Profit</small><b>+{u.profit} pip</b></span>
 <span><small>Rugi</small><b>{u.loss} pip</b></span>
 <span><small>Neto</small><b>{u.net} pip</b></span>
 <span><small>Rata-rata menang</small><b>{u.wins?(u.profit/u.wins).toFixed(2)+' pip':'—'}</b></span>
 <span><small>Rata-rata rugi</small><b>{losses?(u.loss/losses).toFixed(2)+' pip':'—'}</b></span>
 <span><small>Profit factor</small><b>{u.loss<0?(u.profit/-u.loss).toFixed(3):'—'}</b></span>
 </div>})}</section>}
 {feed.cutoff&&<small>Detail tersedia untuk posisi aktif dan sinyal yang selesai sejak {dateName(feed.cutoff)} WIB. {hasOld?'Termasuk '+archived.n+' hasil selesai dari arsip.':'Hasil yang lebih lama disimpan sebagai rekap.'}</small>}
 {months.length>0&&<details className="sm-months"><summary>Rekap tiap bulan · {months.length} bulan</summary>
 <div><table><thead><tr>{['Bulan','WR','Selesai','TP','SL','Cut profit','Cut loss','Neto (pip)','Aktif','Pending','Cancel','Data terputus'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{months.map(x=><tr key={x.m}><td><button onClick={()=>change('month',x.m+'-01')}>{monthName(x.m)}</button></td><td data-name="WR">{x.wr==null?'—':x.wr+'%'}</td><td data-name="Selesai">{x.n}</td><td data-name="TP">{x.tp}</td><td data-name="SL">{x.sl}</td><td data-name="Cut profit">{x.cp}</td><td data-name="Cut loss">{x.cl}</td><td data-name="Neto (pip)">{x.net}</td><td data-name="Aktif">{x.active}</td><td data-name="Pending">{x.pending}</td><td data-name="Cancel">{x.cancel}</td><td data-name="Data terputus">{x.missing}</td></tr>)}</tbody></table></div></details>}
 </>}
 {period==='all'&&gate&&<p>WR terbaru · {gate.wr==null?'Belum ada hasil':gate.wr.toFixed(1)+'% dari '+gate.n+' hasil'} · maks. 20 hasil dalam 7 hari
 {gate.days.filter(d=>d.wr!=null).map(d=><small key={d.date}>{d.date} · WR {d.wr.toFixed(1)}%</small>)}</p>}
 {period==='all'&&info&&<small>{info.error||info.reason}</small>}
 {oldOnly?<p>Periode arsip · Hanya statistik yang tersedia.</p>:<>
 {hasOld&&<small>Jumlah tab menunjukkan detail yang masih tersedia. Rekap di atas juga mencakup arsip.</small>}
 <div className="sm-filters">{['Aktif / Pending','Selesai','Cancel','Data terputus'].map((label,i)=><button aria-pressed={tab===i} key={label} onClick={()=>{select(i);more(12)}}>{label} ({groups[i].length})</button>)}</div>
 <div className="sm-grid">{groups[tab].slice(0,limit).map(s=><Card key={s.id} s={s}/>)}</div>
 {!groups[tab].length&&ready&&<p>{!rows.length?'Tidak ada data tersimpan untuk periode ini.':'Belum ada sinyal untuk filter ini.'}</p>}
 {groups[tab].length>limit&&<button onClick={()=>more(limit+12)}>Lihat lainnya</button>}
 </>}
 <small>Terakhir diperbarui {format(feed.at)} WIB</small>
 </>;
}
function Diagnostic(){
 const trigger=async()=>{
  for(const [url,name] of [['/api/market?diagnostic=premium','Azusa-Premium-diagnostic.json'],['/api/market?diagnostic=golden','Azusa-Golden-diagnostic.json']]){
   try{
    const res=await fetch(url,{cache:'no-store'});
    if(!res.ok)continue;
    const blob=await res.blob();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
   }catch{}
  }
 };
 return <button type="button" aria-label="Unduh diagnostik Premium dan Golden" className="sm-download" onClick={trigger}><Download size={16}/><span className="sm-download-text">Diagnostik</span></button>;
}
export function PremiumPanel({pair,data,visible,onToggle,selectedId,onSelect,timezone}:{pair:string;data:ReturnType<typeof useBoard>;visible:boolean;onToggle:()=>void;selectedId:string;onSelect:(id:string)=>void;timezone:string}){
 const [tab,setTab]=useState<number|null>(null),[shown,more]=useState(30);
 const rows=(data.feed?.rows??[]).filter(s=>s.market===pair&&s.engine==='Premium').sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const groups=marketPeriodGroups(rows);
 const filter=tab??Math.max(0,groups.findIndex(g=>g.length>0));
 const info=data.feed?.diagnostics?.[pair],back=data.feed?.backfill,coverage=back?.pairs[pair];
 return <section className="golden-panel">
 <div className="golden-panel-heading"><div><span className="golden-eyebrow">MOMENTUM H1 · v4.6.55</span><h3><Sparkles size={18}/>Azusa Premium</h3></div><button className="icon-btn" title="Periksa data terbaru" onClick={data.refresh}><RefreshCw size={15}/></button></div>
 <div className="golden-summary"><span>{pair} · Forex · H1</span><button className={'golden-toggle '+(visible?'on':'')} aria-pressed={visible} onClick={onToggle}>{visible?'Tampil':'Tersembunyi'}</button></div>
 <p className="golden-validation">Senin–Jumat, setiap jam pukul 13.00–19.00 WIB. Order stop berlaku satu jam setelah penutupan H1. Jarak TP sekitar 70% dari jarak SL sebelum biaya.</p>
 <div className={'golden-context '+(data.error||info?.error?'waiting':'ready')}><ShieldCheck size={17}/><div><strong>{data.error?'Sinkronisasi tertunda':info?.error?'Feed tertunda':'Scanner Premium'}</strong><p>{info?.error||info?.reason||'Menunggu data scanner.'}</p></div></div>
 {data.feed?.forexArchive?<p className="golden-validation">Arsip SIM 4.6.55 · 11–18 Des 2026 · {rows.filter(s=>s.mode==="technical-replay"&&day(s.createdAt)>="2026-12-11"&&day(s.createdAt)<="2026-12-18").length} order {pair}. Rilis LIVE ditandai terpisah.</p>:back&&<p className="golden-validation">Replay sejak {format(back.start)} WIB · {back.checked}/{back.total} pair. {back.done?(coverage?.archived?'Arsip SIM 4.6.55 · 11–18 Des digunakan karena feed terbatas.':coverage?.ok?(coverage.partial?'Cakupan pair terbatas.':'Riwayat SIM diperiksa.'):'Histori pair belum tersedia.'):'Sedang memulihkan histori OHLC.'} Riwayat lama dapat memakai H1 tanpa M15. SIM bukan rilis LIVE.</p>}
 {data.feed&&<details className="golden-details"><summary>Riwayat per tanggal · WIB</summary><div className="sm-board sm-side"><Results pair={pair} feed={data.feed} side/></div></details>}
 <div className="golden-list-toolbar"><div className="golden-filters">{['Aktif / Pending','Selesai','Cancel','Data terputus'].map((label,i)=><button key={label} className={filter===i?'selected':''} onClick={()=>{setTab(i);more(30)}}>{label} ({groups[i].length})</button>)}</div><a className="icon-btn tiny" title="Unduh diagnostik Premium" href="/api/market?diagnostic=premium" download="Azusa-Premium-diagnostic.json"><Download size={15}/></a></div>
 <div className="golden-signal-list">{groups[filter].slice(0,shown).map(s=><SignalCard key={s.id} signal={s} market={byId[pair]} timezone={timezone} selected={selectedId===s.id} onClick={()=>onSelect(s.id)}/>)}
 {!groups[filter].length&&<div className="golden-empty"><Clock3 size={22}/><strong>{!data.feed?'Memeriksa candle H1':filter===0?'Belum ada setup Premium aktif':'Belum ada hasil pada filter ini'}</strong><p>{data.error?'Periksa sambungan server.':info?.reason||'Menunggu candle dan riwayat.'}</p></div>}
 {groups[filter].length>shown&&<button className="subtle-button golden-more" onClick={()=>more(shown+30)}>Tampilkan lainnya</button>}</div>
 {data.feed&&<details className="golden-details"><summary>Performa dan statistik</summary><div className="golden-daily"><div className="golden-metrics">{(()=>{const t=combineStats([counters(rows)]);return <div><small>WR gabungan · {pair}</small><strong className={t.wr!=null&&t.wr>=60?'golden-day-good':'golden-day-bad'}>{t.wr==null?'—':t.wr+'%'}</strong><small>{t.tp} TP · {t.sl} SL · {t.cp} CUT PROFIT · {t.cl} CUT LOSS</small><small>Neto {t.net} pip · {t.n} selesai</small></div>})()}</div><p className="golden-validation">Riwayat per tanggal, minggu dan bulan tersedia di atas. Pengaturan tampil hanya menyembunyikan label chart, bukan menghentikan scanner server.</p></div></details>}
 </section>
}
export default function GoldenPage(){
 const [selection,set]=useState(''),{feed:original,error,refresh}=useBoard();
 const [raw,setRaw]=useState(true);
 const [source,chooseSource]=useState('');
 const {snapshot,failed:fxFailed,enabled:fxEnabled}=useFxMarket(original?.at,original?.cutoff);
 const feed:Feed|undefined=useMemo(()=>raw||source==='live'?original:reviewBoard(original),[original,raw,source]);
 const forex=selection==='forex',pair=forex?'':selection;

 const fxVisible=(!pair||byId[pair]?.category==='Forex')&&source!=='live';
 const base=source==='live'&&feed?.live23?.length?[...feed.rows,...feed.live23]:feed?.rows;
 const scoped=(rows:Row[])=>forex?rows.filter(s=>byId[s.market]?.category==='Forex'):rows;
 const filtered:Feed|undefined=feed&&base?{...feed,gates:source?undefined:feed.gates,historyVersion:source||forex?null:feed.historyVersion,rows:scoped(marketRows(base,snapshot,source,"resolvedAt"))}:undefined;
 const simRows:Row[]=snapshot?.rows.filter((s:Row)=>!pair||pair===s.market)??[];
 const todayRows=(filtered?.rows??[]).filter(s=>!pair||s.market===pair);
 const settled=todayRows.filter(s=>s.resolvedAt&&day(s.resolvedAt)===day(feed!.at));
 const stats=combineStats([counters(settled)]);
 return <section id="golden" className="sm-board">
 <header className="sm-header"><div className="sm-line"><h2><Sparkles size={20}/> Signal Market</h2><div className="sm-line"><Diagnostic/><button onClick={refresh} aria-label="Perbarui sinyal"><RefreshCw size={16}/></button></div></div>
 <small>{feed?'Forex 4.6.69 · Pembaruan '+format(feed.at)+' WIB':'Azusa Golden & Premium'}</small>
 {feed&&<small>Sinyal baru · BTC {feed.engines?.BTCUSDT?'v'+feed.engines.BTCUSDT:'menunggu'} · Gold {feed.engines?.XAUUSD?'v'+feed.engines.XAUUSD:'menunggu'} · Forex v4.6.69. Riwayat mengikuti versi saat rilis.</small>}
 {feed&&<div className="sm-pulse">{[['Aktif',todayRows.filter(s=>s.status==='active').length],['Pending',todayRows.filter(s=>s.status==='pending').length],['WR hari ini',stats.wr==null?'—':stats.wr+'%'],['Selesai hari ini',stats.n]].map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>}</header>
 {fxVisible&&fxEnabled&&(snapshot?<small>Forex 22 Des · SIM 4.6.55 sampai {format(snapshot.end)} WIB · {simRows.length} sinyal, {simRows.filter(done).length} selesai, {simRows.filter(open).length} belum selesai saat simulasi berakhir. Hasil simulasi menggantikan hasil Forex tanggal itu di rekap. Pilih LIVE untuk catatan asli.{snapshot.partial||fxFailed?' Data lanjutan belum lengkap.':''}</small>:<small>{fxFailed?'SIM belum tersedia. Rekap memakai catatan tersimpan.':'Memuat hasil simulasi Forex 22 Des…'}</small>)}
 {source===''&&todayRows.some(s=>reviewVersion(s))&&<div className="sm-line"><small>{raw?'LIVE asli':'Simulasi exit dari entry LIVE'} · BTC 21–22 Des · Gold 22 Des WIB{!raw&&todayRows.some(s=>reviewVersion(s)&&!s.liveReview)?' · Data belum lengkap, sebagian hasil masih asli':''}</small><button type="button" onClick={()=>setRaw(!raw)}>{raw?'Lihat hitung ulang':'Lihat LIVE asli'}</button></div>}
 {original&&!forex&&<EntryReview pair={pair} actual={original.live23?.length?[...original.rows,...original.live23]:original.rows}/> }
 {feed?.adjusted21&&<small>21 Des 2026 WIB · SIM {feed.adjusted21Pairs?.map(id=>id==='BTCUSDT'?'BTC v4.6.57':'Gold v4.6.64').join(' dan ')} dihitung ulang.</small>}
 {feed?.pending21&&<small>21 Des 2026 WIB · Pair yang belum selesai masih menampilkan riwayat asli.</small>}
 <div className="sm-controls"><div className="sm-filters">{[['','Gabungan'],['live','LIVE'],['technical-replay','SIM']].map(([key,label])=><button key={key} aria-pressed={source===key} onClick={()=>chooseSource(key)}>{label}</button>)}{(source||forex)&&<small>Hanya periode dengan detail tersimpan</small>}</div>
 <div className="sm-filters"><select aria-label="Pilih pair" value={selection} onChange={e=>set(e.target.value)}><option value="">Semua pair</option><option value="forex">Semua Forex</option>
 {markets.filter(m=>m.category==='Forex'||['BTCUSDT','XAUUSD'].includes(m.id)).map(m=><option key={m.id}>{m.id}</option>)}</select>
 {pair&&<a href={'/chart?signals&symbol='+pair+'&tf='+(byId[pair]?.category==='Forex'?'1h':'15m')}>Buka chart ↗</a>}</div>
 </div>
 {error&&<p role="alert">Sinkronisasi tertunda. Sistem mencoba kembali secara otomatis.</p>}
 {!!feed?.blocked?.length&&<p>Feed tertunda · {feed.blocked.join(', ')}</p>}
 {feed&&filtered?<>{source!=='live'&&feed.forexArchive&&(!pair||byId[pair]?.category==='Forex')?<small>Forex · SIM 4.6.55 · 11–18 Des 2026 · {feed.rows.filter(s=>s.engine==='Premium'&&s.mode==='technical-replay'&&(!pair||s.market===pair)&&day(s.createdAt)>='2026-12-11'&&day(s.createdAt)<='2026-12-18').length} order SIM · {pair||feed.forexArchive.pairs+' pair'} · Termasuk kedaluwarsa</small>:source!=='live'&&feed.backfill&&(!pair||byId[pair]?.category==='Forex')&&<small>{'Forex · SIM sejak '+format(feed.backfill.start)+' WIB · '+feed.backfill.checked+'/'+feed.backfill.total+' pair diperiksa'}</small>}<Results key={selection+source} pair={pair} feed={filtered} base={base} forexOnly={forex} snapshot={snapshot} source={source}/></>:!error&&<p>Memuat Signal Market…</p>}
 </section>
}
