"use client";
import {useEffect,useState,useMemo} from 'react';
import {Download,Sparkles,RefreshCw,ShieldCheck,Clock3} from 'lucide-react';
import {SignalCard} from './golden-panels';
import {markets,byId} from '../lib/instruments.mjs';
import {day,open,done,pip,decimal,publicActive,activationTime,publicResult,resultName} from '../lib/market-policy.mjs';
import type {GoldenSignal} from '../lib/golden-types';
type Row=GoldenSignal & {market:string;engine:string;pips:number|null};
import {counters,combineStats,eventDay,inRange,periodRange,movePeriod} from '../lib/market-history.mjs';
type Feed={forexArchive?:{count:number;pairs:number};cutoff?:string;historyVersion?:string|null;rows:Row[];at:number;net?:number;remaining?:number;day?:string;blocked?:string[];
 backfill?:{start:number;end:number;done:boolean;checked:number;total:number;pairs:Record<string,{ok?:boolean;partial?:boolean;archived?:boolean;error?:string}>};
 gates?:Record<string,{n:number;wr:number|null;days:{date:string;wr:number}[]}>;diagnostics?:Record<string,{reason?:string;error?:string}>};
const format=(stamp:number)=>new Date(stamp*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'});
const names:Record<string,string>={pending:'Pending',active:'Aktif',sl:'SL',tp:'TP',expired:'Kedaluwarsa',cancelled:'Cancel',unresolved:'Data terputus'};
const frames:Record<string,string>={'5m':'M5','15m':'M15','30m':'M30','1h':'H1','4h':'H4','1d':'D1','1w':'W1'};
export function useBoard(enabled=true,url='/api/market'){
 const [feed,set]=useState<Feed>(),[error,fail]=useState(false),[attempt,refresh]=useState(0);
 useEffect(()=>{
  if(!enabled)return;
  let busy=false;
  const controller=new AbortController();
  async function read(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const res=await fetch(url,{signal:controller.signal});
    if(!res.ok)throw Error();
    const data=await res.json();
    if(!Array.isArray(data.rows))throw Error();
    set(data);fail(Date.now()/1000-data.at>150);
   }catch{if(!controller.signal.aborted)fail(true)}finally{busy=false}
  }
  void read();const timer=setInterval(read,60000);document.addEventListener('visibilitychange',read);
  return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',read)};
 },[enabled,url,attempt]);
 return {feed,error,refresh:()=>refresh(n=>n+1)};
}
function Card({s,free=false}:{s:Row;free?:boolean}){
 const fmt=(n:number)=>n.toFixed(byId[s.market].precision);
 const distance=(v:number)=>decimal(Math.abs(v-s.entry)/pip(s.market));
 const tone=s.status==='pending'?'pending':s.status==='active'?'active':done(s)?(s.r??0)>0?'win':(s.r??0)<0?'loss':'flat':'flat';
 return <article className="sm-card" data-tone={tone}>
 <div className="sm-line sm-meta"><span>{s.mode==='technical-replay'?'SIM':'LIVE'} · {s.engine} {s.version&&'v'+s.version}</span><a href={'/chart?signals&symbol='+s.market+'&tf='+s.timeframe}>Chart ↗</a></div>
 <div className="sm-line"><b>{s.market} · <span className={'sm-'+s.side}>{s.side.toUpperCase()}{s.orderType==="stop"?" STOP":""}</span> {frames[s.timeframe]}</b><strong>{done(s)?resultName(s):names[s.status]}</strong></div>
 <small>Konfluensi {s.orderType==="stop"?Math.round(s.score):s.score}/100 · {s.mode==='technical-replay'?'Simulasi OHLC':'Observasi virtual'}</small>
 <div className="sm-levels">{([['Entry',s.entry],['TP',s.tp],['SL',s.sl]] as const).map(([k,v])=><span key={k}><small>{k}</small><b>{fmt(v)}</b>{k!=='Entry'&&<small>{distance(v)} pip</small>}</span>)}</div>
 <small>{free?'Aktif':'Rilis'} {format(free?activationTime(s):s.createdAt)} WIB</small>
 {s.status==='pending'&&<small>{s.orderType==="stop"?"Stop":"Limit"} {s.validFrom?format(s.validFrom)+' – ':''}{format(s.expiresAt)} WIB</small>}
 {s.trailingStop&&<small>SL berjalan {fmt(s.trailingStop.price)}</small>}
 {s.status==='unresolved'&&s.resolvedAt&&<small>Data belum lengkap pada {format(s.resolvedAt)} WIB. Hasil belum dihitung.</small>}
 {s.status!=='unresolved'&&s.resolvedAt&&<small>Selesai {format(s.resolvedAt)} WIB {s.pips!=null&&<b>{s.pips>0?'+':''}{s.pips} pip</b>}</small>}
 </article>;
}
export function PublicFeed(){
 const {feed,error}=useBoard(true,'/api/signals');
 const active=error?[]:feed?.rows.filter(publicActive)??[];
 const results=feed?.rows.filter(s=>publicResult(s)&&s.resolvedAt!=null&&day(s.resolvedAt)===feed?.day)??[];
 return <section id="sinyal" className="sm-board"><h2>Sinyal gratis</h2>
 <p>Signal Market</p>
 {error&&<p role="alert">Pembaruan tertunda. Menunggu data terbaru.</p>}
 {feed?<><p><b>{feed.day} · {feed.net ?? 0} pip</b></p>
 <div className="sm-grid">{active.map(s=><Card key={s.id} s={s} free/>)}</div>
 {!error&&!active.length&&<p>Belum ada sinyal gratis yang aktif.</p>}
 {results.length>0&&<><h3>Hasil hari ini · WIB</h3><div className="sm-grid">{results.map(s=><Card key={s.id} s={s} free/>)}</div></>}</>:!error&&<p>Memuat sinyal…</p>}</section>;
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
function Results({feed,pair,side=false}:{feed:Feed;pair:string;side?:boolean}){
 const [date,setDate]=useState(''),[tf,frame]=useState(''),[basis,setBasis]=useState<Basis>('resolvedAt');
 const [period,choose]=useState<Period>('all'),[chosen,select]=useState<number|null>(null),[limit,more]=useState(12);
 const {history,ready,failed,retry}=useHistory(feed.historyVersion);
 const today=day(feed.at),anchor=date||today,range=periodRange(period,anchor);
 const matches=(s:{market:string;timeframe:string})=>(!pair||s.market===pair)&&(!tf||tf===s.timeframe);
 const recent=feed.rows.filter(matches);
 const old=history.filter(s=>s.basis===basis&&matches(s));
 const rows=recent.filter(s=>inRange(eventDay(s,basis),range))
 .sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const archived=combineStats(old.filter(s=>inRange(s.date,range)));
 const t=combineStats([archived,counters(rows)]),groups=[rows.filter(open),rows.filter(done),rows.filter(s=>!open(s)&&!done(s))];
 const tab=chosen??(groups[0].length?0:groups[1].length?1:2);
 const gate=feed.gates?.[pair],info=feed.diagnostics?.[pair];
 const hasOld=archived.n+archived.cancel+archived.missing>0;
 const oldOnly=hasOld&&!rows.length;
 const months=useMemo(()=>{
  const byMonth=new Map<string,{items:Row[];parts:Summary[]}>();
  function bucket(m:string){
   if(!byMonth.has(m))byMonth.set(m,{items:[],parts:[]});
   return byMonth.get(m)!;
  }
  for(const s of recent){
   const d=eventDay(s,basis);
   if(d)bucket(d.slice(0,7)).items.push(s);
  }
  for(const s of old)bucket(s.date.slice(0,7)).parts.push(s);
  return [...byMonth.keys()].sort().reverse().map(m=>{
   const {items,parts}=byMonth.get(m)!;
   return {m,...combineStats([counters(items),...parts])};
  });
 },[feed.rows,history,basis,pair,tf]);
 function change(mode:Period,value=''){
  choose(mode);setDate(value);more(12);select(mode==='all'?null:1);
 }
 const title=period==='all'?'Semua periode':period==='month'?monthName(anchor.slice(0,7)):period==='week'?dateName(range[0])+' – '+dateName(range[1]):dateName(anchor);
 return <>
 <div className="sm-filters"><select aria-label="Timeframe" value={tf} onChange={e=>frame(e.target.value)}><option value="">Semua TF</option>{Object.entries(frames).filter(([k])=>k!=='5m'||!side).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select aria-label="Dasar tanggal" value={basis} onChange={e=>setBasis(e.target.value as Basis)}><option value="resolvedAt">Tanggal selesai</option><option value="createdAt">Tanggal rilis</option><option value="filledAt">Tanggal aktivasi</option></select></div>
 <div className="sm-filters" role="group" aria-label="Periode">{(Object.keys(periods) as Period[]).map(key=><button key={key} aria-pressed={period===key} onClick={()=>change(key)}>{periods[key]}</button>)}</div>
 {period!=='all'&&<div className="sm-filters">
 <button aria-label="Periode sebelumnya" onClick={()=>change(period,movePeriod(period,anchor,-1))}>‹</button>
 {period==='month'?<input aria-label="Bulan WIB" type="month" value={anchor.slice(0,7)} max={today.slice(0,7)} onChange={e=>change(period,e.target.value?e.target.value+'-01':'')}/>:
 <input aria-label={period==='week'?'Pilih tanggal dalam minggu':'Tanggal WIB'} type="date" value={anchor} max={today} onChange={e=>change(period,e.target.value)}/>}
 <button aria-label="Periode berikutnya" disabled={range[1]>=today} onClick={()=>change(period,movePeriod(period,anchor,1))}>›</button>
 <button onClick={()=>change(period)}>{period==='day'?'Hari ini':period==='week'?'Minggu ini':'Bulan ini'}</button>
 </div>}
 <b aria-live="polite">{title} · WIB</b>
 {!ready?failed?<div role="alert">Arsip belum termuat. <button onClick={retry}>Coba lagi</button></div>:<small>Memuat statistik arsip…</small>:<>
 <div className="sm-stats">{Object.entries({'Winrate':t.wr==null?'—':t.wr+'%', 'Profit':t.profit+' pip','SL':t.slPips+' pip','Neto':t.net+' pip','Jumlah TP':t.tp,'Jumlah SL':t.sl,'Cut profit':t.cp,'Cut loss':t.cl,'Selesai':t.n,'Menang':t.wins,'Cancel':t.cancel,'Data terputus':t.missing}).map(([k,v])=><span key={k}><small>{k}</small><b>{v}</b></span>)}</div>
 <small>Rugi total {t.loss} pip · WR sesuai filter sumber sinyal. Target 60% belum terjamin.</small>
 {feed.cutoff&&<small>Detail tersedia untuk posisi aktif dan sinyal yang selesai sejak {dateName(feed.cutoff)} WIB. {hasOld?'Termasuk '+archived.n+' hasil selesai dari arsip.':'Hasil yang lebih lama disimpan sebagai rekap.'}</small>}
 {months.length>0&&<details className="sm-months"><summary>Rekap tiap bulan · {months.length} bulan</summary>
 <div><table><thead><tr>{['Bulan','WR','Selesai','TP','SL','Cut profit','Cut loss','Neto (pip)'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{months.map(x=><tr key={x.m}><td><button onClick={()=>change('month',x.m+'-01')}>{monthName(x.m)}</button></td><td data-name="WR">{x.wr==null?'—':x.wr+'%'}</td><td data-name="Selesai">{x.n}</td><td data-name="TP">{x.tp}</td><td data-name="SL">{x.sl}</td><td data-name="Cut profit">{x.cp}</td><td data-name="Cut loss">{x.cl}</td><td data-name="Neto (pip)">{x.net}</td></tr>)}</tbody></table></div></details>}
 </>}
 {period==='all'&&gate&&<p>WR terbaru · {gate.wr==null?'Belum ada hasil':gate.wr.toFixed(1)+'% dari '+gate.n+' hasil'} · maks. 20 hasil dalam 7 hari
 {gate.days.filter(d=>d.wr!=null).map(d=><small key={d.date}>{d.date} · WR {d.wr.toFixed(1)}%</small>)}</p>}
 {period==='all'&&info&&<small>{info.error||info.reason}</small>}
 {oldOnly?<p>Periode arsip · Hanya statistik yang tersedia.</p>:<>
 {hasOld&&<small>Detail yang masih tersedia</small>}
 <div className="sm-filters">{['Aktif','Selesai','Cancel'].map((label,i)=><button aria-pressed={tab===i} key={label} onClick={()=>{select(i);more(12)}}>{label} ({groups[i].length})</button>)}</div>
 <div className="sm-grid">{groups[tab].slice(0,limit).map(s=><Card key={s.id} s={s}/>)}</div>
 {!groups[tab].length&&ready&&<p>{!rows.length?'Tidak ada data tersimpan untuk periode ini.':'Belum ada sinyal untuk filter ini.'}</p>}
 {groups[tab].length>limit&&<button onClick={()=>more(limit+12)}>Lihat lainnya</button>}
 </>}
 <small>Terakhir diperbarui {format(feed.at)} WIB</small>
 </>;
}
function Diagnostic(){
 return <a aria-label="Unduh diagnostik Premium" className="sm-download" href="/api/market?diagnostic" download="Signal-Market-Azusa-Premium.json"><Download size={16}/> Diagnostik</a>
}
export function PremiumPanel({pair,data,visible,onToggle,selectedId,onSelect,timezone}:{pair:string;data:ReturnType<typeof useBoard>;visible:boolean;onToggle:()=>void;selectedId:string;onSelect:(id:string)=>void;timezone:string}){
 const [tab,setTab]=useState<number|null>(null),[shown,more]=useState(30);
 const rows=(data.feed?.rows??[]).filter(s=>s.market===pair&&s.engine==='Premium').sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const groups=[rows.filter(open),rows.filter(done),rows.filter(s=>!open(s)&&!done(s))];
 const filter=tab??(groups[0].length?0:1);
 const info=data.feed?.diagnostics?.[pair],back=data.feed?.backfill,coverage=back?.pairs[pair];
 return <section className="golden-panel">
 <div className="golden-panel-heading"><div><span className="golden-eyebrow">MOMENTUM H1 · v4.6.55</span><h3><Sparkles size={18}/>Azusa Premium</h3></div><button className="icon-btn" title="Periksa data terbaru" onClick={data.refresh}><RefreshCw size={15}/></button></div>
 <div className="golden-summary"><span>{pair} · Forex · H1</span><button className={'golden-toggle '+(visible?'on':'')} aria-pressed={visible} onClick={onToggle}>{visible?'Tampil':'Tersembunyi'}</button></div>
 <p className="golden-validation">Senin–Jumat 13.00–19.14 WIB · Evaluasi setiap awal jam. Order stop aktif satu jam setelah candle acuan tutup. TP sekitar 0,7R. Target 60% belum teruji LIVE.</p>
 <div className={'golden-context '+(data.error||info?.error?'waiting':'ready')}><ShieldCheck size={17}/><div><strong>{data.error?'Sinkronisasi tertunda':info?.error?'Feed tertunda':'Scanner Premium'}</strong><p>{info?.error||info?.reason||'Menunggu data scanner.'}</p></div></div>
 {data.feed?.forexArchive?<p className="golden-validation">Arsip SIM 11–18 Des 2026 · {rows.filter(s=>s.mode==="technical-replay"&&day(s.createdAt)>="2026-12-11"&&day(s.createdAt)<="2026-12-18").length} order {pair}. Rilis LIVE ditandai terpisah.</p>:back&&<p className="golden-validation">Replay sejak {format(back.start)} WIB · {back.checked}/{back.total} pair. {back.done?(coverage?.archived?'Arsip SIM 11–18 Des digunakan karena feed terbatas.':coverage?.ok?(coverage.partial?'Cakupan pair terbatas.':'Riwayat SIM diperiksa.'):'Histori pair belum tersedia.'):'Sedang memulihkan histori OHLC.'} Riwayat lama dapat memakai H1 tanpa M15. SIM bukan rilis LIVE.</p>}
 {data.feed&&<details className="golden-details"><summary>Riwayat per tanggal · WIB</summary><div className="sm-board sm-side"><Results pair={pair} feed={data.feed} side/></div></details>}
 <div className="golden-list-toolbar"><div className="golden-filters">{['Aktif','Selesai','Cancel'].map((label,i)=><button key={label} className={filter===i?'selected':''} onClick={()=>{setTab(i);more(30)}}>{label} ({groups[i].length})</button>)}</div><a className="icon-btn tiny" title="Unduh diagnostik Premium" href="/api/market?diagnostic" download="Azusa-Premium-diagnostic.json"><Download size={15}/></a></div>
 <div className="golden-signal-list">{groups[filter].slice(0,shown).map(s=><SignalCard key={s.id} signal={s} market={byId[pair]} timezone={timezone} selected={selectedId===s.id} onClick={()=>onSelect(s.id)}/>)}
 {!groups[filter].length&&<div className="golden-empty"><Clock3 size={22}/><strong>{!data.feed?'Memeriksa candle H1':filter===0?'Belum ada setup Premium aktif':'Belum ada hasil pada filter ini'}</strong><p>{data.error?'Periksa sambungan server.':info?.reason||'Menunggu candle dan riwayat.'}</p></div>}
 {groups[filter].length>shown&&<button className="subtle-button golden-more" onClick={()=>more(shown+30)}>Tampilkan lainnya</button>}</div>
 {data.feed&&<details className="golden-details"><summary>Performa dan statistik</summary><div className="golden-daily"><div className="golden-metrics">{(()=>{const t=combineStats([counters(rows)]);return <div><small>WR gabungan · {pair}</small><strong className={t.wr!=null&&t.wr>=60?'golden-day-good':'golden-day-bad'}>{t.wr==null?'—':t.wr+'%'}</strong><small>{t.tp} TP · {t.sl} SL · {t.cp} CUT PROFIT · {t.cl} CUT LOSS</small><small>Neto {t.net} pip · {t.n} selesai</small></div>})()}</div><p className="golden-validation">Riwayat per tanggal, minggu dan bulan tersedia di atas. Pengaturan tampil hanya menyembunyikan label chart, bukan menghentikan scanner server.</p></div></details>}
 </section>
}
export default function GoldenPage(){
 const [selection,set]=useState(''),{feed,error,refresh}=useBoard();
 const forex=selection==='forex',pair=forex?'':selection;
 const [source,chooseSource]=useState('');
 const filtered=feed&&{...feed,gates:source?undefined:feed.gates,historyVersion:source||forex?null:feed.historyVersion,rows:feed.rows.filter(s=>(!forex||byId[s.market]?.category==='Forex')&&(!source||s.mode===source))};
 const todayRows=(filtered?.rows??[]).filter(s=>!pair||s.market===pair);
 const settled=todayRows.filter(s=>s.resolvedAt&&day(s.resolvedAt)===day(feed!.at));
 const stats=combineStats([counters(settled)]);
 return <section id="golden" className="sm-board">
 <header className="sm-header"><div className="sm-line"><h2><Sparkles size={20}/> Signal Market</h2><div className="sm-line"><Diagnostic/><button onClick={refresh} aria-label="Perbarui sinyal"><RefreshCw size={16}/></button></div></div>
 <small>{feed?'Pembaruan '+format(feed.at)+' WIB':'Azusa Golden & Premium'}</small>
 {feed&&<div className="sm-pulse">{[['Aktif',todayRows.filter(s=>s.status==='active').length],['Pending',todayRows.filter(s=>s.status==='pending').length],['WR hari ini',stats.wr==null?'—':stats.wr+'%'],['Selesai hari ini',stats.n]].map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>}</header>
 <div className="sm-controls"><div className="sm-filters">{[['','Gabungan'],['live','LIVE'],['technical-replay','SIM']].map(([key,label])=><button key={key} aria-pressed={source===key} onClick={()=>chooseSource(key)}>{label}</button>)}{(source||forex)&&<small>Hanya periode dengan detail tersimpan</small>}</div>
 <div className="sm-filters"><select aria-label="Pilih pair" value={selection} onChange={e=>set(e.target.value)}><option value="">Semua pair</option><option value="forex">Semua Forex</option>
 {markets.filter(m=>m.category==='Forex'||['BTCUSDT','XAUUSD'].includes(m.id)).map(m=><option key={m.id}>{m.id}</option>)}</select>
 {pair&&<a href={'/chart?signals&symbol='+pair+'&tf='+(byId[pair]?.category==='Forex'?'1h':'15m')}>Buka chart ↗</a>}</div>
 </div>
 {error&&<p role="alert">Sinkronisasi tertunda. Periksa waktu data.</p>}
 {!!feed?.blocked?.length&&<p>Feed tertunda · {feed.blocked.join(', ')}</p>}
 {feed&&filtered?<>{source!=='live'&&feed.forexArchive&&(!pair||byId[pair]?.category==='Forex')?<small>Forex · 11–18 Des 2026 · {feed.rows.filter(s=>s.engine==='Premium'&&s.mode==='technical-replay'&&(!pair||s.market===pair)&&day(s.createdAt)>='2026-12-11'&&day(s.createdAt)<='2026-12-18').length} order SIM · {pair||feed.forexArchive.pairs+' pair'} · Termasuk kedaluwarsa</small>:source!=='live'&&feed.backfill&&(!pair||byId[pair]?.category==='Forex')&&<small>{'Forex · SIM sejak '+format(feed.backfill.start)+' WIB · '+feed.backfill.checked+'/'+feed.backfill.total+' pair diperiksa'}</small>}<Results key={selection+source} pair={pair} feed={filtered}/></>:!error&&<p>Memuat Signal Market…</p>}
 </section>
}
