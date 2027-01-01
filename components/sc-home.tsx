"use client"
import './member-impact.css';
import { impactQueue } from '../lib/impact-queue.mjs';
import {PublicFeed} from "./sc-golden-page";
import { isBiquote } from "../lib/feed-presentation";
import { CalendarImpact } from "./calendar-impact";
import { calendarImpactLevel } from "../lib/calendar-impact.mjs";
import {useEffect,useState} from "react"
import {ArrowUpRight, ArrowRight, CalendarDays, Sparkles, CandlestickChart, Radio, Newspaper, Activity, Maximize2, ChevronDown, ChevronLeft,ChevronRight,  LockKeyhole, Check} from "lucide-react"
import { Brand, SignalContent, PredictionContent, PredictionCounts, siteRequest, type User, type Signal, type PredictionFeed } from "../components/sc-shared"
import ForexCalculator from "../components/sc-forex-calculator"
import dynamic from "next/dynamic";
import SentimentPage from "./sc-sentiment";
import Updates from "./sc-updates";
import Link from 'next/link';
import {SoundSettings} from './member-sound';
import {Unread} from "./sc-alerts";
import PortalShell, {portalSections} from "./sc-portal-shell";
import { wibDay, wibWeekStart } from "../lib/wib-calendar.mjs"

const MarketNews=dynamic(()=>import("./sc-market-news"));
const MarketOutlook=dynamic(()=>import('./sc-golden-page').then(m=>m.MarketOutlook));
const GoldenPage=dynamic(()=>import("./sc-golden-page"));
const IndicatorPage=dynamic(()=>import("./sc-indicator-page"));
const SupportPage=dynamic(()=>import("./sc-support"));

import PublicHeader from "./sc-public-header";
import {Community} from "./sc-community";
const coins=["BTC","ETH","SOL","XRP"]
const names=["Bitcoin","Ethereum","Solana","XRP"]
const colors=["#f7981a","#657bea","#15161a","#ebb51a","#202a35"]
function Coin({i}:{i:number}){return <span className="coin" style={{background:colors[i]}}>{["₿","♦","≋","❖","✕"][i]}</span>}
type Bar={open:number,high:number,low:number,close:number,volume:number,time:number}
const price=(n:number)=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:n<10?4:2})
const date=(n:number|string)=>new Date(n).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})
const request=siteRequest<any>
function useBars(coin:string,tf:string){
 const key=coin+"USDT-"+tf
 const [state,set]=useState({key:"",bars:[] as Bar[],history:true})
 useEffect(()=>{
  let running=true,fresh=false
  request("/api/snapshot?file="+key+".json").then(d=>{if(running&&!fresh)set({key,bars:d.bars.slice(-61),history:true})}).catch(()=>{})
  const refresh=()=>request("/api/history?symbol="+coin+"USDT&provider=auto&limit=70&frame="+tf).then(d=>{
   if(running&&d.bars?.length>2){fresh=true;set({key,bars:d.bars.slice(-61),history:true})}
  }).catch(()=>{})
  refresh();const id=setInterval(refresh,120000)
  return ()=>{running=false;clearInterval(id)}
 },[key])
 return state.key===key?state.bars:[]
}
function Graph({bars,mini=false}:{bars:Bar[],mini?:boolean}){
 if(!bars.length)return <div className={mini?"spark":"graph"}>…</div>
 const low=Math.min(...bars.map(b=>b.low)),high=Math.max(...bars.map(b=>b.high)),vol=Math.max(1,...bars.map(b=>b.volume))
 const y=(v:number)=>8+166*(high-v)/(high-low||1)
 const dx=450/bars.length,last=bars.at(-1)!.close
 if(mini)return <svg className="spark" viewBox="0 0 450 185" preserveAspectRatio="none"><polyline fill="none" stroke={last>=bars[0].open?"#21976d":"#e56e62"} strokeWidth="2" vectorEffect="non-scaling-stroke" points={bars.map((b,i)=>i*dx+","+y(b.close)).join(" ")}/></svg>
 return <svg className="graph" viewBox="0 0 531 234" role="img" aria-label="Candlestick dan volume dalam USDT">
 {[0,1,2,3,4].map(i=><g key={i}><path d={"M0 "+(8+i*41.5)+"h455"} stroke="#e7eeea"/><text opacity={Math.abs(8+i*41.5-y(last))<18?0:1} x="466" y={12+i*41.5}>{price(high-(high-low)*i/4)}</text></g>)}
 {bars.map((b,i)=>{const x=(i+.5)*dx;return <g key={b.time} fill={b.close>=b.open?"#179869":"#ed7565"}><title>{date(b.time*1000)} WIB · {price(b.close)}</title><rect x={x-.65} width="1.3" y={y(b.high)} height={Math.max(1,y(b.low)-y(b.high))}/><rect x={x-dx*.35} width={dx*.7} y={Math.min(y(b.close),y(b.open))} height={Math.max(2,Math.abs(y(b.close)-y(b.open)))}/><rect x={x-dx*.35} y={210-29*b.volume/vol} width={dx*.7} height={29*b.volume/vol} opacity=".35"/></g>})}
 <path d={"M0 "+y(last)+"h461"} stroke="#258262" strokeDasharray="4 4"/><rect x="459" width="72" height="21" y={y(last)-10} rx="4" fill="#22684e"/><text x="495" textAnchor="middle" y={y(last)+4} fill="white">{price(last)}</text>
 {[0,.28,.56,.84].map(k=>{const b=bars[Math.floor(k*bars.length)];return <text key={k} x={450*k} y="231">{new Date(b.time*1000).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</text>})}
 </svg>
}
function change(b:Bar[]){if(!b.length)return null;const n=(b.at(-1)!.close/b[0].open-1)*100;return <span className={n>=0?"plus":"minus"} title="Perubahan selama rentang chart">{n>=0?"+":""}{n.toFixed(2)}%</span>}
function Ticker({i}:{i:number}){
 const b=useBars(coins[i],"1h")
 return <a className="tick" href={"/chart?symbol="+coins[i]+"USDT&tf=1h"}><Coin i={i}/><div><b>{coins[i]}</b> {change(b)}<p>{b.length?"$"+price(b.at(-1)!.close):"—"}</p></div><Graph mini bars={b}/></a>
}
function Market(){
 const [tf,set]=useState("1h"),[i,choose]=useState(0)
 const bars=useBars(coins[i],tf),last=bars.at(-1)
 return <div className="art">
 <svg className="waves" viewBox="0 0 900 620" fill="none" aria-hidden="true">{Array.from({length:32},(_,j)=><path key={j} d={`M-10 ${330+j*7} C240 ${600+j*8} 310 ${140-j*7} 555 ${215+j*6} S805 ${90+j*8} 982 ${60+j*10}`} stroke="#97c7b1" strokeWidth=".85"/>)}</svg>
 <div className="marketbox">
 <div className="row"><Coin i={i}/><label className="pair">{coins[i]}/USDT <ChevronDown size={16}/><select aria-label="Pilih aset" value={i} onChange={e=>choose(+e.target.value)}>{names.map((n,j)=><option key={n} value={j}>{n}</option>)}</select></label><a className="expand" aria-label="Perbesar chart" href={"/chart?symbol="+coins[i]+"USDT&tf="+tf}><Maximize2 size={17}/></a></div>
 <div className="row value">{last?"$"+price(last.close):"—"}{change(bars)}</div>
 <div className="row frames">{["5m","15m","1h","4h","1d"].map(t=><button key={t} aria-pressed={tf===t} onClick={()=>set(t)}>{t.toUpperCase()}</button>)}<small>{last?new Date(last.time*1000).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jakarta"}):"Riwayat"} · WIB</small></div>
 <Graph bars={bars}/>
 </div></div>
}
type EventRow = {
  id: string; scheduledAt: number; title: string; importance: number; currency: string;
  actual: string | null; forecast: string | null; previous: string | null;
  timePrecision: string; sourceUrl: string | null;
};
type Agenda = { events: EventRow[]; provider: string; sourceUrl: string; scope: string };

export function Calendar({member=false}:{member?:boolean}={}) {
  const [selected,select]=useState('');
  const [clock,setClock]=useState(()=>Date.now());
  useEffect(()=>{
    if(!member)return;
    const timer=setInterval(()=>setClock(Date.now()),15000);
    return ()=>clearInterval(timer);
  },[member]);
  const [mode, pick] = useState(1);
  const [impact, filter] = useState(0);
  const [offset, page] = useState(0);
  const [data, setData] = useState<Agenda | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const next = await siteRequest<Agenda>("/api/agenda");
        if (active) { setData(next); setError(false); }
      } catch {
        if (active) setError(true);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 120000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const today = wibDay(member?clock:Date.now());
  const monday = wibWeekStart(today);
  const rows = data?.events.filter(event => {
    const eventDay = wibDay(event.scheduledAt * 1000);
    const matches = mode === 3 ? eventDay >= monday && eventDay < monday + 7 : eventDay - today === mode - 1;
    return matches && (impact === 0 || calendarImpactLevel(event.importance) >= impact);
  }) ?? [];
  const start = offset >= rows.length ? 0 : offset;
  const high:EventRow[]=member?impactQueue(rows,clock):[];
  const index=Math.max(0,high.findIndex(e=>e.id===selected));
  const focus=high[index];
  const move=(n:number)=>select(high[(index+n+high.length)%high.length].id);
  const exact=focus?.timePrecision==='exact';

  return <section id="kalender">
    <h2><CalendarDays/>Kalender ekonomi</h2>
    <div className="row filters">
      {["Kemarin","Hari ini","Besok","Minggu ini"].map((label,i) =>
        <button key={label} aria-pressed={i===mode} onClick={() => { pick(i); select(""); page(0); }}>{label}</button>)}
      <select aria-label="Dampak" value={impact} onChange={event => { filter(+event.target.value); page(0); }}>
        <option value="0">Semua dampak</option><option value="2">Sedang &amp; tinggi</option><option value="3">Tinggi</option>
      </select>
    </div>
    {member&&data&&<aside className="hi-box" aria-label="Sorotan dampak tinggi">
      <div className="hi-head"><strong><Activity size={17}/> High impact · {high.length}</strong>
        {high.length>1&&<div className="hi-nav"><button aria-label="Rilis penting sebelumnya" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>{index+1} / {high.length}<button aria-label="Rilis penting berikutnya" onClick={()=>move(1)}><ChevronRight size={18}/></button></div>}
      </div>
      {focus?<div aria-live="polite" className="hi-body" key={focus.id}>
        <div className="hi-when"><b>{exact?new Date(focus.scheduledAt*1000).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'})+' WIB':'Tentatif'}</b>
          <span>{new Date(focus.scheduledAt*1000).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',weekday:'short',day:'numeric',month:'short'})}</span></div>
        <div className="hi-name"><span>{focus.currency} · {focus.actual!=null?'Dirilis':!exact?'Jam belum pasti':focus.scheduledAt*1000<=clock?'Jadwal terlewati':index===0?'Rilis berikutnya':'Terjadwal'}</span><strong>{focus.title}</strong></div>
        <div className="hi-values">{['Aktual','Perkiraan','Sebelumnya'].map((label,i)=><div key={label}>{label}<b>{[focus.actual,focus.forecast,focus.previous][i]??'—'}</b></div>)}</div>
      </div>:<div>Tidak ada agenda berdampak tinggi pada periode ini.</div>}
      {error&&<small>Data tersimpan · pembaruan tertunda</small>}
      {focus&&<button className="hi-toggle" aria-pressed={impact===3} onClick={()=>{filter(impact===3?0:3);page(0)}}>{impact===3?'Tampilkan semua dampak':'Hanya dampak tinggi'}</button>}
    </aside>}
    <div className="panel">
      {rows.slice(start,start+6).map(row => <div className="event" data-important={member&&calendarImpactLevel(row.importance)===3||undefined} key={row.id}>
        <small>{row.timePrecision === "exact" ? date(row.scheduledAt*1000) + " WIB" : new Date(row.scheduledAt*1000).toLocaleDateString("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",year:"numeric"}) + " · jam tentatif"}</small>
        <b>{row.currency}</b>
        <div>{row.sourceUrl && !isBiquote(row.sourceUrl) ? <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer"><b>{row.title}</b></a> : <b>{row.title}</b>}
          <p style={{marginTop:4}}><CalendarImpact impact={row.importance}/></p></div>
        {[row.actual,row.forecast,row.previous].map((value,index) => <div key={index}>
          <small>{["Aktual","Perkiraan","Sebelumnya"][index]}</small><p>{value ?? "—"}</p>
        </div>)}
      </div>)}
      {!rows.length && <p className="empty">{!data ? error ? "Sumber kalender sedang tidak tersedia." : "Memuat jadwal…" : "Tidak ada rilis pada filter ini."}</p>}
    </div>
    <div className="row paging">
      <small>{data?.scope ? `${data.scope} · ` : ""}WIB</small>
      {rows.length > 6 && <><button aria-label="Halaman sebelumnya" disabled={!start} onClick={() => page(start-6)}><ChevronLeft/></button>
        {start/6+1} / {Math.ceil(rows.length/6)}<button aria-label="Halaman berikutnya" disabled={start+6>=rows.length} onClick={() => page(start+6)}><ChevronRight/></button></>}
    </div>
  </section>;
}

export function Predictions({ user }: { user: User | null }) {
  const [state, setState] = useState<{ role?: User["role"]; feed: PredictionFeed | null; failed: boolean }>({ feed: null, failed: false });
  const feed = state.role === user?.role ? state.feed : null;
  const failed = state.role === user?.role && state.failed;
  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      clearTimeout(timer);
      let delay = 15000;
      try {
        const data = await siteRequest<PredictionFeed>(user ? "/api/prediksi" : "/api/prediksi?scope=public");
        if (!current) return;
        setState({ role: user?.role, feed: data, failed: false });
        const serverTime = Date.parse(data.serverTime);
        for (const card of data.items) {
          if (!card.waiting || !card.reveal_at) continue;
          const wait = Date.parse(card.reveal_at) - serverTime;
          if (wait > 0 && wait < delay) delay = wait + 150;
        }
      } catch {
        if (!current) return;
        setState(previous => ({ role: user?.role, feed: previous.role===user?.role ? previous.feed : null, failed: true }));
      }
      timer = setTimeout(refresh, delay);
    }
    void refresh();
    return () => { current = false; clearTimeout(timer); };
  }, [user?.role]);

  return <section id="prediksi"><div className="row heading"><h2><Radio/>Prediksi News</h2>
    {user?.role === "admin" && <a className="outline" href="/admin?tab=prediksi">Tulis prediksi</a>}
  </div>
  {feed && <PredictionCounts feed={feed}/>}
  <div className="panel">
    {feed?.items.map(prediction => <article key={prediction.id}><PredictionContent prediction={prediction}/></article>)}
    {!feed?.items.length && <p className="empty">{failed ? "Prediksi belum tersedia." : feed ? "Belum ada prediksi dari admin." : "Memuat prediksi…"}</p>}
  </div></section>;
}
export function FreeSignals(_props:{admin:boolean}){return <PublicFeed/>}
const benefits = [
 { label: "Signal Market", detail: "Azusa Golden untuk Gold dan Bitcoin, Azusa Premium untuk forex", Icon: Sparkles },
 { label: "Chart & indikator", detail: "Pasang indikator atau buat sendiri", Icon: CandlestickChart },
 { label: "Berita & prediksi", detail: "30+ Sumber Berita Pasar + Prediksi News Market Akurat Tak Terbatas", Icon: Newspaper },
];

function MemberOffer() {
 return <div className="sc-offer">
   <div className="row sc-offer-head"><span className="sc-icon"><LockKeyhole size={22}/></span><b>SimpleCuan Member</b><span className="sc-ten">Khusus 10 Orang!</span></div>
   <div className="sc-price"><strong>Rp. 100.000</strong><small>Per 3 Bulan</small></div>
   <div className="sc-benefits">{benefits.map(({ label, detail, Icon }) => <div className="row" key={label}>
     <Icon size={20}/><div><b>{label}</b><p>{detail}</p></div><Check size={17}/>
   </div>)}</div>
   <a className="solid" href="/paket">Lihat paket promo <ArrowUpRight size={17}/></a>
 </div>;
}

export default function Home() {
 useEffect(() => {
   siteRequest<{user: User | null;reason?:string}>("/api/session").then(data => {if(data.reason==="expired")location.replace("/paket?reason=expired");else if(data.user) location.replace(data.user.role==="admin"?"/admin":"/portal/beranda");}).catch(() => {});
 }, []);
 return <div className="sc" id="home">
 <PublicHeader/> 
 <main><div className="hero"><div className="wrap split"><div className="copy">
   <h1>Trading jadi<br/>lebih <em>simpel.</em></h1>
   <p>Pantau sinyal gratis, Prediksi News, dan jadwal rilis ekonomi.</p>
   <div className="row"><a className="solid" href="/sinyal"><Sparkles size={18}/> Sinyal Gratis</a>
   <a className="outline" href="https://t.me/simplecuanchat" target="_blank" rel="noopener noreferrer">Join Komunitas <ArrowUpRight size={17}/></a></div>
 </div><MemberOffer/></div></div>
 <div className="wrap body"><FreeSignals admin={false}/><Calendar/><Predictions user={null}/><ForexCalculator/>
 <section id="member" className="sc-join">
   <div><h2>Akses member</h2><p>Promo mulai Rp100.000 untuk 3 bulan.</p></div>
   <div className="row"><a className="outline" href="/masuk">Sudah punya akun</a><a className="solid" href="/paket">Lihat paket promo <ArrowUpRight size={17}/></a></div>
 </section></div></main>
 <footer><div className="wrap row"><Brand href="#home" indonesia/><small>Yuk, pantau pasar bareng SimpleCuan Indonesia!</small></div></footer></div>;
}

export function MemberPortal({user,section}:{user:User;section:string}) {
 return <PortalShell user={user} section={section}>
  {section==='suara'&&<SoundSettings/>}
  {section==='update'&&<Updates/>}
  {section==='beranda'&&<>
    <div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Halo, {user.username}.</h1></div><a className="solid" href="/chart"><CandlestickChart size={18}/> Buka chart</a></div>
    <div className="sc-dashboard-grid"><div className="sc-dash-market"><h2>Ringkasan pasar</h2><Market/></div><div className="sc-dash-shortcuts"><h2>Menu cepat</h2><div className="sc-shortcut-grid">{portalSections.filter(x=>x.id!=='beranda').map(({id,label,Icon})=><Link prefetch={false} key={id} href={'/portal/'+id}><Icon size={20}/><b>{label}</b><Unread category={id}/><ArrowUpRight size={15}/></Link>)}</div></div></div>
    <div className="sc-dashboard-tickers"><h2>Kripto</h2><div className="ticks">{coins.map((c,i)=><Ticker key={c} i={i}/>)}</div></div>
    <p className="note sc-device-notice">Keamanan akun: sesi, perangkat/browser, waktu aktivitas, dan perkiraan wilayah akses dicatat untuk mencegah penggunaan akun bersama. Lokasi bukan GPS.</p>
  </>}
  {section==='kalender'&&<Calendar member/>}
  {section==='prediksi'&&<Predictions user={user}/>}
  {section==='market'&&<MarketOutlook/>}
  {section==='sentimen'&&<SentimentPage/>}
  {section==='golden'&&<GoldenPage/>}
  {section==='indikator'&&<IndicatorPage/>}
  {section==='berita'&&<MarketNews/>}
  {section==='kalkulator'&&<ForexCalculator/>}
  {section==='komunitas'&&<Community/>}
  {section==='support'&&<SupportPage user={user}/>}
 </PortalShell>;
}
