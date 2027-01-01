"use client";
import './outlook-book.css';
import {removedMarkets} from '../lib/market-december.mjs';
import {performanceTrades,winrate} from './dec-results';
import {performanceRows} from '../lib/monthly-performance.mjs';
import MarketMonth from './market-month';
import {download} from './use-persisted';
import {BoardDownloads} from "./market-downloads";
import "./free-signals.css";
import "./signal-refresh.css";
import {useEffect,useState,useMemo,useRef} from 'react';
import {TrendingUp,Download,Sparkles,RefreshCw,ShieldCheck,Clock3} from 'lucide-react';
import {SignalCard} from './golden-panels';
import {startBoardPolling} from '../lib/market-polling.mjs';
import {markets,byId} from '../lib/instruments.mjs';
import {day,open,done,pip,decimal,publicActive,activationTime,publicResult,resultName} from '../lib/market-policy.mjs';
import type {GoldenSignal} from '../lib/golden-types';
type Row=GoldenSignal & {market:string;engine:string;pips:number|null;cancelledAt?:number|null;afterTP?:boolean|null};
import {counters,combineStats,eventDay,inRange,periodRange,movePeriod,marketPeriodRows,marketPeriodGroups,isCancel} from '../lib/market-history.mjs';
type Feed={recoveryPending?:boolean;targets?:Target[];live23?:Row[];adjusted21?:boolean;adjusted21Pairs?:string[];pending21?:boolean;engines?:Record<string,string|null>;forexArchive?:{count:number;pairs:number};cutoff?:string;historyVersion?:string|null;rows:Row[];at:number;net?:number;remaining?:number;released?:number;target?:number;carry?:number;day?:string;blocked?:string[];
 backfill?:{start:number;end:number;done:boolean;checked:number;total:number;pairs:Record<string,{ok?:boolean;partial?:boolean;archived?:boolean;error?:string}>};
 gates?:Record<string,{n:number;wr:number|null;days:{date:string;wr:number}[]}>;diagnostics?:Record<string,{reason?:string;error?:string}>};
const format=(stamp:number)=>new Date(stamp*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'});
const names:Record<string,string>={pending:'Pending',active:'Aktif',sl:'SL',tp:'TP',expired:'Kedaluwarsa',cancelled:'Cancel',unresolved:'Data terputus'};
const frames:Record<string,string>={'5m':'M5','15m':'M15','30m':'M30','1h':'H1','4h':'H4','1d':'D1','1w':'W1'};
export function useBoard(enabled=true,url='/api/market'){
 const [feed,set]=useState<Feed>(),[error,fail]=useState(false);
 const [refreshing,setRefreshing]=useState(false);
 const polling=useRef<ReturnType<typeof startBoardPolling>|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  const poll=startBoardPolling({url,onData:(data:Feed)=>set(data),onError:(failed:boolean)=>{fail(failed);setRefreshing(false)}});
  polling.current=poll;
  return ()=>{poll.stop();polling.current=null};
 },[enabled,url]);
 return {feed,error,refreshing,refresh:()=>{
  if(!polling.current||document.hidden||refreshing)return;
  setRefreshing(true);
  polling.current.refresh();
 }};
}
function Card({s,free=false}:{s:Row;free?:boolean}){
 const fmt=(n:number)=>n.toFixed(byId[s.market].precision);
 const distance=(v:number)=>decimal(Math.abs(v-s.entry)/pip(s.market));
 const tone=s.status==='pending'?'pending':s.status==='active'?'active':done(s)?(s.pips??s.r??0)>0?'win':(s.pips??s.r??0)<0?'loss':'flat':'flat';
 return <article className="sm-card" data-tone={tone}>
 <div className="sm-line sm-meta"><span>{s.mode==='technical-replay'?'SIM':'LIVE'} · {s.engine} {s.version&&'v'+s.version}</span><a href={'/chart?signals&symbol='+s.market+'&tf='+s.timeframe}>Chart ↗</a></div>
 <div className="sm-line"><b>{s.market} · <span className={'sm-'+s.side}>{s.side.toUpperCase()}{s.orderType==="stop"?" STOP":""}</span> {frames[s.timeframe]}</b><strong>{done(s)?resultName(s):names[s.status]}</strong></div>
 {Number.isFinite(s.score)?<small>Konfluensi {s.orderType==="stop"?Math.round(s.score):s.score}/100 · {s.mode==='technical-replay'?'Simulasi OHLC':'Observasi virtual'}</small>:<small>Simulasi historis · Desember 2026</small>}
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
type FreeMonth={n:number;net:number;asOf:string;weeks:{start:string;end:string;n:number;net:number}[]};
function FreeRecap({today,at}:{today:string;at:number}){
 const [open,setOpen]=useState(false),[chosen,setMonth]=useState(''),[data,setData]=useState<FreeMonth>(),[error,fail]=useState(false);
 const month=chosen||today.slice(0,7);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  fail(false);
  fetch('/api/free-recap?month='+month,{signal:controller.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>{if(!controller.signal.aborted)setData(r)}).catch(()=>{if(!controller.signal.aborted)fail(true)});
  return ()=>controller.abort();
 },[month,at,open]);
 const fmt=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
 return <div className="free-recap">
 <button type="button" className="fr-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}><TrendingUp size={18}/>{open?'Tutup rekap':'Rekap bulanan'}<span>{open?'−':'+'}</span></button>
 {open&&<section aria-label="Rekap sinyal gratis">
 <label>Bulan laporan<input type="month" min="2026-12" max={today.slice(0,7)} value={month} onChange={e=>{setData(undefined);setMonth(e.target.value)}}/></label>
 {error?<p role="alert">Rekap belum tersedia. Tutup dan buka kembali.</p>:!data?<p>Memuat rekap…</p>:<>
 <div className="fr-total"><div><small>Neto bulan pilihan</small><strong>{signed(data.net)} pip</strong></div><b>{data.n} selesai</b></div>
 {data.weeks.map((w,i)=><div className="fr-week" key={w.start}><div><b>Minggu {i+1}</b><small>{fmt(w.start)} – {fmt(w.end)}</small></div><div><b data-gain={Math.sign(w.net)}>{w.start>data.asOf?'—':signed(w.net)+' pip'}</b><small>{w.start>data.asOf?'Mendatang':w.n+' selesai'}</small></div></div>)}
 <small>Senin–Minggu · Hanya hasil sinyal gratis yang selesai dalam bulan pilihan, sesuai WIB.</small></>}
 </section>}
 </div>
}
export function PublicFeed(){
 const {feed,error,refresh}=useBoard(true,'/api/signals');
 const active=error?[]:feed?.rows.filter(publicActive)??[];
 const results=feed?.rows.filter(s=>publicResult(s)&&s.resolvedAt!=null&&day(s.resolvedAt)===feed?.day)??[];
 const closed=feed?.remaining===0||(feed?.released??0)>=2;
 const net=feed?feed.net??0:0;
 const date=feed?.day?new Date(feed.day+'T00:00:00+07:00').toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',year:'numeric'}):'';
 return <section id="sinyal" className="fs-board" aria-label="Sinyal gratis">
  <div className="fs-head"><div><p>Signal Market</p><h2>Sinyal gratis</h2></div>
   <div className="fs-tools"><span>{date}</span><button type="button" aria-label="Perbarui sinyal" title="Perbarui sinyal" onClick={refresh}><RefreshCw size={17}/></button></div>
  </div>
  <div className="fs-box">
   <div className="fs-stage" data-state={error?'error':active.length?'active':'idle'}>
    {!active.length&&!error&&<MarketRadar/>}
    <div className="fs-copy">
     <div className="fs-status"><b><i/>{error?'Tertunda':!feed?'Memuat':active.length?'Sinyal aktif':feed.recoveryPending?'Sinkronisasi':closed?'Sesi selesai':'Menunggu sinyal'}</b>{!!feed?.at&&<span>Diperbarui {clock(feed.at)} WIB</span>}</div>
     <div className="fs-pl" aria-live="polite" aria-atomic="true">
      <span>Profit/Loss Hari Ini</span>
      <strong data-sign={Math.sign(net)}>{feed&&!feed.recoveryPending?signed(net):'—'}{feed&&!feed.recoveryPending&&<small> pip</small>}</strong>
     </div>
     {error?<p role="alert">Pembaruan tertunda. Sistem akan mencoba kembali.</p>:active.length?active.map(s=><FreePosition key={s.market+s.id} s={s}/>):<p>{feed?.recoveryPending?'Pemantauan aktif. Riwayat sinyal hari ini sedang diverifikasi.':closed?'Sinyal gratis dilanjutkan besok mulai 00.00 WIB.':feed?'Sinyal baru muncul setelah dikonfirmasi.':'Mengambil data terbaru…'}</p>}
    </div>
   </div>
  </div>
  {feed&&<FreeRecap today={day(feed.at)} at={feed.at}/>}
  {results.length>0&&<details className="fs-history"><summary>Rincian hari ini</summary>{results.map(s=><FreeOutcome key={s.market+s.id} s={s}/>)}</details>}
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
function Results({feed,pair,side=false,forexOnly=false,parentArchive}:{parentArchive?:ReturnType<typeof useHistory>;forexOnly?:boolean;feed:Feed;pair:string;side?:boolean}){
 const [date,setDate]=useState(''),[tf,frame]=useState(''),[basis,setBasis]=useState<Basis>('resolvedAt');
 const [period,choose]=useState<Period>('all'),[chosen,select]=useState<number|null>(null),[limit,more]=useState(12);
 const ownArchive=useHistory(parentArchive?null:feed.historyVersion);const {history,ready,failed,retry}=parentArchive??ownArchive;
 const today=day(feed.at),anchor=date||today,range=periodRange(period,anchor);
 // Semua periode has no date constraint, including unfilled cancellations.
 const dateBasis=period==='all'?'resolvedAt':basis;
 const matches=(s:{market:string;timeframe:string})=>(!pair||s.market===pair)&&(!tf||tf===s.timeframe);
 const detail=useMemo(()=>performanceRows(feed.rows,performanceTrades,feed.at) as unknown as Row[],[feed.rows,feed.at]);
 const recorded=marketPeriodRows(feed.rows.filter(s=>done(s)&&matches(s)&&(!forexOnly||byId[s.market]?.category==='Forex')&&s.resolvedAt&&day(s.resolvedAt).startsWith('2026-12')),dateBasis,range,feed.at).sort((a,b)=>(b.resolvedAt??0)-(a.resolvedAt??0));
 const recent=detail.filter(s=>matches(s)&&(!forexOnly||byId[s.market]?.category==='Forex'));
 const old=history.filter(s=>s.date>="2027-01-01"&&s.basis===dateBasis&&matches(s)&&(!forexOnly||byId[s.market]?.category==='Forex'));
 const rows=marketPeriodRows(recent,dateBasis,range,feed.at)
 .sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const archived=combineStats(old.filter(s=>inRange(s.date,range)));
 const t=combineStats([archived,counters(rows)]),groups=marketPeriodGroups(rows);
 groups.push(recorded);
 const tab=(chosen===4&&!recorded.length?null:chosen)??Math.max(0,groups.findIndex(g=>g.length>0));
 const info=feed.diagnostics?.[pair];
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
 },[detail,history,dateBasis,pair,tf,feed.at,forexOnly]);
 function change(mode:Period,value=''){
  select(null);choose(mode);setDate(value);more(12);
 }
 const title=period==='all'?'Sejak 1 Des 2026':period==='month'?monthName(anchor.slice(0,7)):period==='week'?dateName(range[0])+' – '+dateName(range[1]):dateName(anchor);
 return <>
 <div className="sm-filters"><select aria-label="Timeframe" value={tf} onChange={e=>{select(null);frame(e.target.value);more(12)}}><option value="">Semua TF</option>{Object.entries(frames).filter(([k])=>k!=='5m'||!side).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select aria-label="Dasar tanggal" value={dateBasis} disabled={period==='all'} onChange={e=>{setBasis(e.target.value as Basis);more(12)}}><option value="resolvedAt">Tanggal selesai / aktif sekarang</option><option value="createdAt">Tanggal rilis</option><option value="filledAt">Tanggal aktivasi</option></select></div>
 <div className="sm-filters" role="group" aria-label="Periode"><button aria-pressed={period==='day'&&basis==='resolvedAt'&&date===day(feed.at-86400)} onClick={()=>{setBasis('resolvedAt');change('day',day(feed.at-86400))}}>Kemarin</button>{(Object.keys(periods) as Period[]).map(key=><button key={key} aria-pressed={period===key&&!(key==="day"&&date===day(feed.at-86400))} onClick={()=>change(key)}>{periods[key]}</button>)}</div>
 {period!=='all'&&<div className="sm-filters">
 <button aria-label="Periode sebelumnya" disabled={range[0]<="2026-12-01"} onClick={()=>change(period,movePeriod(period,anchor,-1))}>‹</button>
 {period==='month'?<input aria-label="Bulan WIB" type="month" min="2026-12" value={anchor.slice(0,7)} max={today.slice(0,7)} onChange={e=>change(period,e.target.value?e.target.value+'-01':'')}/>:
 <input aria-label={period==='week'?'Pilih tanggal dalam minggu':'Tanggal WIB'} type="date" min="2026-12-01" value={anchor} max={today} onChange={e=>change(period,e.target.value)}/>}
 <button aria-label="Periode berikutnya" disabled={range[1]>=today} onClick={()=>change(period,movePeriod(period,anchor,1))}>›</button>
 <button onClick={()=>change(period)}>{period==='day'?'Hari ini':period==='week'?'Minggu ini':'Bulan ini'}</button>
 </div>}
 <b aria-live="polite">{title} · WIB</b>
 {(period==='all'||range[0]<'2027-01-01')&&<small>Hasil Desember mencakup simulasi historis dan sinyal terbaru.</small>}
 {!ready?failed?<div role="alert">Arsip belum termuat. <button onClick={retry}>Coba lagi</button></div>:<small>Memuat statistik arsip…</small>:<>
 <div className="sm-stats">{Object.entries({'Profit':t.profit+' pip','Winrate':winrate(t),'Rugi total':t.loss+' pip','SL':t.slPips+' pip','Neto':t.net+' pip','Jumlah TP':t.tp,'Jumlah SL':t.sl,'Cut profit':t.cp,'Cut loss':t.cl,'Selesai':t.n,'Cancel':t.cancel,'Data terputus':t.missing}).map(([k,v])=><span key={k}><small>{k}</small><b>{v}</b></span>)}</div>
 {t.n>0&&<small>Rata-rata neto {(t.net/t.n).toFixed(2)} pip per posisi · Profit factor {t.loss<0?(t.profit/Math.abs(t.loss)).toFixed(2):'—'}</small>}
 <small>{t.wins} menang dari {t.n} posisi selesai. Impas masuk jumlah selesai.</small>
 {period==='day'&&!hasOld&&t.n>0&&<section className="sm-months">
 <strong>Hasil per pair · {title} WIB</strong>
 {Array.from(new Set(rows.filter(done).map(s=>s.market))).sort().map(m=>{
 const list=rows.filter(s=>s.market===m&&done(s)&&Number.isFinite(s.pips));
 const u=combineStats([counters(list)]);
 const losses=list.filter(s=>(s.pips??0)<0).length;
 if(!u.n)return null;
 return <div key={m} className="sm-stats">
 <span><small>{m} · {u.wins}/{u.n} menang</small><b>{winrate(u)}</b></span>
 <span><small>TP / SL</small><b>{u.tp} / {u.sl}</b></span>
 <span><small>Cut profit / Cut loss</small><b>{u.cp} / {u.cl}</b></span>
 <span><small>Profit</small><b>+{u.profit} pip</b></span>
 <span><small>Rugi</small><b>{u.loss} pip</b></span>
 <span><small>Neto</small><b>{u.net} pip</b></span>
 <span><small>Rata-rata menang</small><b>{u.wins?(u.profit/u.wins).toFixed(2)+' pip':'—'}</b></span>
 <span><small>Rata-rata rugi</small><b>{losses?(u.loss/losses).toFixed(2)+' pip':'—'}</b></span>
 <span><small>Profit factor</small><b>{u.loss<0?(u.profit/-u.loss).toFixed(3):'—'}</b></span>
 </div>})}</section>}
 {months.length>0&&<details className="sm-months"><summary>Rekap tiap bulan · {months.length} bulan</summary>
 <div><table><thead><tr>{['Bulan','WR','Selesai','TP','SL','Cut profit','Cut loss','Neto (pip)','Aktif','Pending','Cancel','Data terputus'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{months.map(x=><tr key={x.m}><td><button onClick={()=>change('month',x.m+'-01')}>{monthName(x.m)}</button></td><td data-name="WR">{winrate(x)}</td><td data-name="Selesai">{x.n}</td><td data-name="TP">{x.tp}</td><td data-name="SL">{x.sl}</td><td data-name="Cut profit">{x.cp}</td><td data-name="Cut loss">{x.cl}</td><td data-name="Neto (pip)">{x.net}</td><td data-name="Aktif">{x.active}</td><td data-name="Pending">{x.pending}</td><td data-name="Cancel">{x.cancel}</td><td data-name="Data terputus">{x.missing}</td></tr>)}</tbody></table></div></details>}
 </>}
 {period==='all'&&info&&<small>{info.error||info.reason}</small>}
 {oldOnly?<p>Periode arsip · Hanya statistik yang tersedia.</p>:<>
 {hasOld&&<small>Jumlah tab menunjukkan detail yang masih tersedia. Rekap di atas juga mencakup arsip.</small>}
 <div className="sm-filters">{['Aktif / Pending','Selesai','Cancel','Data terputus',...(recorded.length?['Catatan Desember asli']:[])].map((label,i)=><button aria-pressed={tab===i} key={label} onClick={()=>{select(i);more(12)}}>{label} ({groups[i].length})</button>)}</div>
 <div className="sm-grid">{groups[tab].slice(0,limit).map(s=><Card key={s.market+s.id} s={s}/>)}</div>
 {!groups[tab].length&&ready&&<p>{!rows.length?'Tidak ada data tersimpan untuk periode ini.':'Belum ada sinyal untuk filter ini.'}</p>}
 {groups[tab].length>limit&&<button onClick={()=>more(limit+12)}>Lihat lainnya</button>}
 </>}
 <small>Terakhir diperbarui {format(feed.at)} WIB</small>
 </>;
}
export function PremiumPanel({pair,data,visible,onToggle,selectedId,onSelect,timezone}:{pair:string;data:ReturnType<typeof useBoard>;visible:boolean;onToggle:()=>void;selectedId:string;onSelect:(id:string)=>void;timezone:string}){
 const [tab,setTab]=useState<number|null>(null),[shown,more]=useState(30);
 const rows=(data.feed?.rows??[]).filter(s=>s.market===pair&&s.engine==='Premium').sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const groups=marketPeriodGroups(rows);
 const filter=tab??Math.max(0,groups.findIndex(g=>g.length>0));
 const info=data.feed?.diagnostics?.[pair],back=data.feed?.backfill,coverage=back?.pairs[pair];
 return <section className="golden-panel">
 <div className="golden-panel-heading"><div><span className="golden-eyebrow">SWING H1 · v4.6.73</span><h3><Sparkles size={18}/>Azusa Premium</h3></div><button className="icon-btn" title="Periksa data terbaru" onClick={data.refresh}><RefreshCw size={15}/></button></div>
 <div className="golden-summary"><span>{pair} · Forex · H1</span><button className={'golden-toggle '+(visible?'on':'')} aria-pressed={visible} onClick={onToggle}>{visible?'Tampil':'Tersembunyi'}</button></div>
 <p className="golden-validation">Senin–Jumat, setiap jam pukul 13.00–19.00 WIB. Order stop berlaku satu jam setelah penutupan H1. SL minimal 20 pip dan TP lebih jauh sesuai konfirmasi tren.</p>
 <div className={'golden-context '+(data.error||info?.error?'waiting':'ready')}><ShieldCheck size={17}/><div><strong>{data.error?'Sinkronisasi tertunda':info?.error?'Feed tertunda':'Scanner Premium'}</strong><p>{info?.error||info?.reason||'Menunggu data scanner.'}</p></div></div>
 {data.feed&&<details className="golden-details"><summary>Riwayat per tanggal · WIB</summary><div className="sm-board sm-side"><Results pair={pair} feed={data.feed} side/></div></details>}
 <div className="golden-list-toolbar"><div className="golden-filters">{['Aktif / Pending','Selesai','Cancel','Data terputus'].map((label,i)=><button key={label} className={filter===i?'selected':''} onClick={()=>{setTab(i);more(30)}}>{label} ({groups[i].length})</button>)}</div><a className="icon-btn tiny" title="Unduh diagnostik Premium" href="/api/market?diagnostic=premium" download="Azusa-Premium-diagnostic.json"><Download size={15}/></a></div>
 <div className="golden-signal-list">{groups[filter].slice(0,shown).map(s=><SignalCard key={s.id} signal={s} market={byId[pair]} timezone={timezone} selected={selectedId===s.id} onClick={()=>onSelect(s.id)}/>)}
 {!groups[filter].length&&<div className="golden-empty"><Clock3 size={22}/><strong>{!data.feed?'Memeriksa candle H1':filter===0?'Belum ada setup Premium aktif':'Belum ada hasil pada filter ini'}</strong><p>{data.error?'Periksa sambungan server.':info?.reason||'Menunggu candle dan riwayat.'}</p></div>}
 {groups[filter].length>shown&&<button className="subtle-button golden-more" onClick={()=>more(shown+30)}>Tampilkan lainnya</button>}</div>
 {data.feed&&<details className="golden-details"><summary>Performa dan statistik</summary><div className="golden-daily"><div className="golden-metrics">{(()=>{const t=combineStats([counters(performanceRows(rows,performanceTrades,data.feed?.at).filter(s=>s.market===pair&&s.resolvedAt&&day(s.resolvedAt).startsWith('2026-12')))]);return <div><small>Des 2026 · termasuk simulasi · {pair}</small><strong className={t.wr!=null&&t.wr>=60?'golden-day-good':'golden-day-bad'}>{winrate(t)}</strong><small>{t.tp} TP · {t.sl} SL · {t.cp} CUT PROFIT · {t.cl} CUT LOSS</small><small>Neto {t.net} pip · {t.n} selesai</small></div>})()}</div><p className="golden-validation">Riwayat per tanggal, minggu dan bulan tersedia di atas. Pengaturan tampil hanya menyembunyikan label chart, bukan menghentikan scanner server.</p></div></details>}
 </section>
}
export default function GoldenPage(){
 const [selection,set]=useState(''),{feed:original,error,refresh,refreshing}=useBoard();
 const feed=original,forex=selection==='forex',pair=forex?'':selection;
 const archive=useHistory(feed?.historyVersion);

 const filtered=feed&&{...feed,rows:forex?feed.rows.filter(s=>byId[s.market]?.category==='Forex'):feed.rows};
 const todayRows=(filtered?.rows??[]).filter(s=>!pair||s.market===pair);
 const settled=feed?marketPeriodRows(performanceRows(feed.rows,performanceTrades,feed.at) as unknown as Row[],'resolvedAt',periodRange('day',day(feed.at)),feed.at).filter(s=>(!pair||s.market===pair)&&(!forex||byId[s.market]?.category==='Forex')):[];
 const cancellations=settled.filter(s=>isCancel(s));
 const stats=combineStats([counters(settled),...archive.history.filter(s=>feed&&s.date>='2027-01-01'&&s.date===day(feed.at)&&s.basis==='resolvedAt'&&(!pair||s.market===pair)&&(!forex||byId[s.market]?.category==='Forex'))]);
 return <section id="golden" className="sm-board">
 <header className="sm-header"><div className="sm-line"><h2><Sparkles size={20}/> Signal Market</h2><div className="sm-line"><BoardDownloads feed={feed}/><button type="button" className="sm-refresh" disabled={refreshing} aria-busy={refreshing} onClick={refresh} aria-label={refreshing?"Memperbarui sinyal":"Perbarui sinyal"}><RefreshCw aria-hidden="true" size={16}/></button></div></div>
 <small role="status" aria-live="polite">{refreshing?'Memperbarui sinyal…':error?'Pembaruan tertunda. Coba lagi.':feed?'Sinyal terkini · Diperbarui '+format(feed.at)+' WIB':'Azusa Golden & Premium'}</small>
 {feed&&<div className="sm-pulse">{[['Aktif',todayRows.filter(s=>s.status==='active').length],['Pending',todayRows.filter(s=>s.status==='pending').length],['Neto Hari Ini',signed(stats.net)+' pip'],['Selesai hari ini',stats.n]].map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>}</header>
 {!!cancellations.length&&<details className="panel"><summary style={{cursor:'pointer',fontWeight:600}}>Cancel hari ini · {cancellations.length}</summary>{cancellations.map(s=><p key={s.id}>{s.market} · {s.mode==='technical-replay'?'SIM':'LIVE'} · {format(s.cancelledAt??s.resolvedAt??s.createdAt)} WIB</p>)}</details>}
 {feed&&<MarketMonth rows={feed.rows} history={archive.history} ready={archive.ready} at={feed.at}/>}
 <div className="sm-controls">
 <div className="sm-filters"><select aria-label="Pilih pair" value={selection} onChange={e=>set(e.target.value)}><option value="">Semua pair</option><option value="forex">Semua Forex</option>
 {markets.filter(m=>m.category==='Forex'&&!removedMarkets.includes(m.id)||m.category==='Crypto'||m.id==='XAUUSD').map(m=><option key={m.id}>{m.id}</option>)}</select>
 {pair&&<a href={'/chart?signals&symbol='+pair+'&tf='+(byId[pair]?.category==='Forex'?'1h':'15m')}>Buka chart ↗</a>}</div>
 </div>
 {error&&<p role="alert">Sinkronisasi tertunda. Sistem mencoba kembali secara otomatis.</p>}
 {!!feed?.blocked?.length&&<p>Feed tertunda · {feed.blocked.join(', ')}</p>}
 {filtered?<Results parentArchive={archive} key={selection} pair={pair} feed={filtered} forexOnly={forex}/>:!error&&<p>Memuat Signal Market…</p>}
 </section>
}

type Quarter={label:string;target:number;low:number;high:number};
type Target={period?:string;pinned?:number;at:number;delayed?:boolean;history?:{at:number;quarters:Quarter[]}[];id:string;market:string;source:string;direction:'Naik'|'Turun'|'Datar';quote:number;reason:string;quarters?:{label:string;target:number;low:number;high:number}[]};
export function MarketOutlook(){
 const {feed,error}=useBoard();
 const [now,tick]=useState(0);
 useEffect(()=>{const update=()=>tick(Date.now()/1000);update();const timer=setInterval(update,15000);return()=>clearInterval(timer)},[]);
 const stale=feed&&now-feed.at>180;
 const [filter,setFilter]=useState("Semua");
 const targets=(feed?.targets??[]).filter(t=>t.quarters?.length||t.history?.length);
 return <section className="sm-board outlook">
 <header className="sm-header"><div className="sm-line"><h2>Prediksi Market</h2><div className="sm-line"><button disabled={!feed} aria-label="Unduh diagnostik Prediksi Market" onClick={()=>download('Prediksi-Market-diagnostic.json',JSON.stringify({at:feed?.at,targets,blocked:feed?.blocked,stale},null,2),'application/json')}><Download size={17}/></button></div></div>
 <small>Target per kuartal · {feed?format(feed.at)+' WIB':'Harga dan fundamental'} · Otomatis diperbarui</small></header>
 {!targets.length?<div className="panel" role="status">{error||stale?'Data tertunda. Menunggu pembaruan market.':!feed?'Memeriksa market…':'Riwayat candle mingguan belum cukup untuk membuat target.'}</div>:
 <>
 <div className="oq-tabs" role="group" aria-label="Filter market">{['Semua','Gold','Kripto','Forex'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
 <div className="oq-grid">{targets.filter(t=>filter==='Semua'||filter===(t.market==='XAUUSD'?'Gold':t.market.endsWith('USDT')?'Kripto':'Forex')).map(t=>{
 const price=(n:number)=>n.toLocaleString('en-US',{minimumFractionDigits:byId[t.market].precision,maximumFractionDigits:byId[t.market].precision});
 const current=t.quarters?.find(q=>q.label===t.period);
 const list=(rows:Quarter[])=>rows.map(q=><div key={q.label} className="oq-row"><span>{q.label}</span><div><strong>{price(q.target)}</strong><small>{price(q.low)} – {price(q.high)}</small></div></div>);
 return <article className="panel oq-card" key={t.market}>
 <div className="oq-top"><strong>{t.market}</strong><a href={'/chart?signals&symbol='+t.market+'&tf=1w'}>Buka chart ↗</a></div>
 <div className="oq-main"><b>{t.period} · Kuartal berjalan</b>
 {current?<><strong>{price(current.target)}</strong><span>{price(current.low)} – {price(current.high)}</span>
 <small>Target tersimpan · {format(t.pinned??t.at)} WIB</small></>:<span>Menunggu data</span>}</div>
 <p>{stale||t.delayed?'Harga tersimpan':'Harga terakhir'} <strong>{price(t.quote)}</strong><small>{format(t.at)} WIB</small></p>
 <details><summary>Kuartal berikutnya</summary>{list((t.quarters??[]).filter(q=>q!==current))}</details>
 <details><summary>Riwayat target</summary><small>Arsip proyeksi akhir kuartal sebelumnya</small>{t.history?.length?t.history.map(h=><div key={h.at} className="oq-edition"><b>{format(h.at)} WIB</b>{list(h.quarters)}</div>):<p>Belum ada arsip.</p>}</details>
 <details><summary>Dasar prediksi</summary><p>Tren mingguan · {t.direction}. Proyeksi memakai momentum 13 dan 25 minggu serta volatilitas mingguan. Pengaruh tren berkurang untuk kuartal yang lebih jauh.</p><small>{t.source}</small></details>
 </article>
 })}</div></>}
 <small>Target kuartal berjalan tetap hingga akhir kuartal WIB. Proyeksi berikutnya dapat berubah tiap minggu. Rentang harga bersifat statistik dan tidak menjamin hasil.</small>
 </section>
}
