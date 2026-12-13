"use client"
import { isBiquote } from "../lib/feed-presentation";
import {useEffect,useState} from "react"
import {ArrowUpRight, ArrowRight, Menu,X, CalendarDays, Sparkles, CandlestickChart, Radio, Newspaper, Activity, Maximize2, ChevronDown, ChevronLeft,ChevronRight, TrendingUp,ChartNoAxesCombined, LockKeyhole, Check, UserRound} from "lucide-react"
import { Brand, ThemeToggle, SignalContent, PredictionContent, PredictionCounts, siteRequest, type User, type Signal, type PredictionFeed } from "../components/sc-shared"
import ForexCalculator from "../components/sc-forex-calculator"
import PortalShell, {portalSections} from "./sc-portal-shell";
import { wibDay, wibWeekStart } from "../lib/wib-calendar.mjs"

const nav=[["sinyal","Sinyal"],["kalender","Kalender"],["prediksi","Prediksi News"],["kalkulator","Kalkulator"],["member","Member"]]
const coins=["BTC","ETH","SOL","BNB","XRP"]
const names=["Bitcoin","Ethereum","Solana","BNB","XRP"]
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

function Calendar() {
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

  const today = wibDay(Date.now());
  const monday = wibWeekStart(today);
  const rows = data?.events.filter(event => {
    const eventDay = wibDay(event.scheduledAt * 1000);
    const matches = mode === 3 ? eventDay >= monday && eventDay < monday + 7 : eventDay - today === mode - 1;
    return matches && event.importance >= impact;
  }) ?? [];
  const start = offset >= rows.length ? 0 : offset;

  return <section id="kalender">
    <h2><CalendarDays/>Kalender ekonomi</h2>
    <div className="row filters">
      {["Kemarin","Hari ini","Besok","Minggu ini"].map((label,i) =>
        <button key={label} aria-pressed={i===mode} onClick={() => { pick(i); page(0); }}>{label}</button>)}
      <select aria-label="Dampak" value={impact} onChange={event => { filter(+event.target.value); page(0); }}>
        <option value="0">Semua dampak</option><option value="2">Sedang &amp; tinggi</option><option value="3">Tinggi</option>
      </select>
    </div>
    <div className="panel">
      {rows.slice(start,start+6).map(row => <div className="event" key={row.id}>
        <small>{row.timePrecision === "exact" ? date(row.scheduledAt*1000) + " WIB" : new Date(row.scheduledAt*1000).toLocaleDateString("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",year:"numeric"}) + " · jam tentatif"}</small>
        <b>{row.currency}</b>
        <div>{row.sourceUrl && !isBiquote(row.sourceUrl) ? <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer"><b>{row.title}</b></a> : <b>{row.title}</b>}
          <p>{["","Rendah","Sedang","Tinggi"][row.importance]}</p></div>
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

function Predictions({ user }: { user: User | null }) {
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
        const data = await siteRequest<PredictionFeed>("/api/prediksi");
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

  return <section id="prediksi"><div className="row heading"><h2><Radio/>Prediksi news</h2>
    {user?.role === "admin" && <a className="outline" href="/admin?tab=prediksi">Tulis prediksi</a>}
  </div>
  {feed && <PredictionCounts feed={feed}/>}
  <div className="panel">
    {feed?.items.map(prediction => <article key={prediction.id}><PredictionContent prediction={prediction}/></article>)}
    {!feed?.items.length && <p className="empty">{failed ? "Prediksi belum tersedia." : feed ? "Belum ada prediksi dari admin." : "Memuat prediksi…"}</p>}
  </div></section>;
}
function FreeSignals({ admin }: { admin: boolean }) {
 const [items,set] = useState<Signal[] | null>(null);
 const [failed,setFailed] = useState(false);
 useEffect(() => { siteRequest<Signal[]>("/api/signals").then(set).catch(() => setFailed(true)); }, []);
 return <section id="sinyal"><div className="row heading"><h2><Sparkles/>Sinyal gratis</h2>
   {admin && <a className="outline" href="/admin?tab=signals">Terbitkan sinyal</a>}
 </div>
 {items?.length ? <div className="cards">{items.map(signal => <article className="panel" key={signal.id}><SignalContent signal={signal}/></article>)}</div>
   : <p className="empty panel">{failed ? "Sinyal gratis belum tersedia." : items ? "Belum ada sinyal dari admin." : "Memuat sinyal…"}</p>}
 </section>;
}
type NewsSource = { name: string; topic: string; url: string; articles: { title: string; url: string }[] };
function News() {
 const [sources,set] = useState<NewsSource[] | null>(null);
 const [selected,select] = useState("");
 const [failed,setFailed] = useState(false);
 useEffect(() => { siteRequest<NewsSource[]>("/api/kabar").then(set).catch(() => setFailed(true)); }, []);
 return <section id="berita"><h2><Newspaper/>Berita pasar</h2>
   <div className="row filters">
   {[{name:"Semua sumber"}, ...sources || []].map(({name},i) => <button key={name} aria-pressed={selected===(i?name:"")} onClick={() => select(i?name:"")}>{name}</button>)}
   </div>
   {sources ? <div className="cards">{sources.filter(s => !selected || s.name===selected).map(source =>
     <article className="panel" key={source.name}>
       <a className="row" href={source.url} target="_blank" rel="noopener noreferrer"><strong>{source.name}</strong><ArrowUpRight size={17}/></a>
       <small>{source.topic}</small>
       {source.articles.map(item => <a className="headline" href={item.url} key={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>)}
       {!source.articles.length && <small className="sc-source-fallback">Baca di situs sumber</small>}
     </article>
   )}</div> : <p className="empty panel">{failed ? "Berita belum dapat dimuat." : "Memuat berita…"}</p>}
 </section>;
}
const benefits = [
 { label: "Azusa Golden", detail: "Sinyal otomatis Forex, Gold dan Kripto", Icon: Sparkles },
 { label: "Chart & indikator", detail: "Pasang indikator atau buat sendiri", Icon: CandlestickChart },
 { label: "Berita & prediksi", detail: "5 sumber Indonesia dan analisis member", Icon: Newspaper },
];

function MemberOffer() {
 return <div className="sc-offer">
   <div className="row sc-offer-head"><span className="sc-icon"><LockKeyhole size={22}/></span><b>SimpleCuan Member</b><span>10 orang</span></div>
   <div className="sc-price"><small>Mulai</small><strong>Rp100 ribuan</strong></div>
   <div className="sc-benefits">{benefits.map(({ label, detail, Icon }) => <div className="row" key={label}>
     <Icon size={20}/><div><b>{label}</b><p>{detail}</p></div><Check size={17}/>
   </div>)}</div>
   <a className="solid" href="https://t.me/simplecuanfx" target="_blank" rel="noopener noreferrer">Hubungi SimpleCuan <ArrowUpRight size={17}/></a>
 </div>;
}

function GoldenTools({section}:{section?:"golden"|"indikator"} = {}) {
 return <>
 {section!=="indikator" && <section id="golden"><div className="row heading"><h2><Sparkles/>Azusa Golden</h2><a className="outline" href="/chart?signals">Semua sinyal <ArrowUpRight size={16}/></a></div>
 <div className="cards">{[["XAUUSD","Emas / Dolar AS"],["BTCUSDT","Bitcoin / Tether"],["EURUSD","Euro / Dolar AS"]].map(([pair,label],i) =>
   <a key={pair} href={"/chart?signals&symbol="+pair+"&tf=15m"}><div className="row">{i===1?<Coin i={0}/>:<span className={"coin c"+i}>{i===0?"Au":"€"}</span>}
   <div><h3>{pair}</h3><p>{label}</p></div><ArrowUpRight/></div><div className="action">Lihat sinyal <ArrowRight size={15}/></div></a>
 )}</div></section>}
 {section!=="golden" && <section id="indikator"><div className="row heading"><h2><Activity/>Indikator</h2><a className="outline" href="/chart?library">Pustaka <ArrowUpRight size={16}/></a></div>
 <div className="cards four">{[["ema","EMA","Tren harga"],["rsi","RSI","Momentum"],["bb","Bollinger Bands","Volatilitas"],["macd","MACD","Perubahan tren"]].map(([id,name,label],i) =>
   <a key={id} href={"/chart?add="+id}>{[<TrendingUp key="1"/>,<Activity key="2"/>,<ChartNoAxesCombined key="3"/>,<CandlestickChart key="4"/>][i]}
   <h3>{name}</h3><p>{label}</p><div className="action">Pasang di chart <ArrowRight size={15}/></div></a>
 )}</div><a className="sc-create-indicator" href="/chart?editor">Buat indikator <ArrowUpRight size={16}/></a></section>}
 </>;
}

export default function Home() {
 const [open,toggle] = useState(false);
 useEffect(() => {
   siteRequest<{user: User | null}>("/api/session").then(data => {if(data.user) location.replace(data.user.role==="admin"?"/admin":"/portal/beranda");}).catch(() => {});
 }, []);
 return <div className="sc" id="home">
 <header><div className="wrap row"><Brand href="#home"/><nav className={open?"shown":""}>
   {nav.map(([id,label]) => <a key={id} onClick={() => toggle(false)} href={"#"+id}>{label}</a>)}
 </nav><div className="row sc-nav-actions"><ThemeToggle/>
   <a className="solid" href="/masuk"><UserRound size={17}/> Masuk</a>
   <button className="hamb" aria-label="Menu" aria-expanded={open} onClick={() => toggle(!open)}>{open?<X/>:<Menu/>}</button>
 </div></div></header>
 <main><div className="hero"><div className="wrap split"><div className="copy">
   <h1>Trading jadi<br/>lebih <em>simpel.</em></h1>
   <p>Pantau sinyal gratis, prediksi admin, dan jadwal rilis ekonomi.</p>
   <div className="row"><a className="solid" href="#member"><LockKeyhole size={18}/> Lihat Akses Member</a>
   <a className="outline" href="#sinyal">Sinyal gratis <ArrowRight size={17}/></a></div>
 </div><MemberOffer/></div></div>
 <div className="wrap body"><FreeSignals admin={false}/><Calendar/><Predictions user={null}/><ForexCalculator/>
 <section id="member" className="sc-join">
   <div><h2>Akses member</h2><p>Mulai 100 ribuan untuk 10 orang.</p></div>
   <div className="row"><a className="outline" href="/masuk">Sudah punya akun</a><a className="solid" href="https://t.me/simplecuanfx" target="_blank" rel="noopener noreferrer">Hubungi SimpleCuan <ArrowUpRight size={17}/></a></div>
 </section></div></main>
 <footer><div className="wrap row"><Brand href="#home"/><small>Yuk, pantau pasar bareng SimpleCuan!</small></div></footer></div>;
}

export function MemberPortal({user,section}:{user:User;section:string}) {
 return <PortalShell user={user} section={section}>
  {section==='beranda'&&<>
    <div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Halo, {user.username}.</h1></div><a className="solid" href="/chart"><CandlestickChart size={18}/> Buka chart</a></div>
    <div className="sc-dashboard-grid"><div className="sc-dash-market"><h2>Ringkasan pasar</h2><Market/></div><div className="sc-dash-shortcuts"><h2>Menu cepat</h2><div className="sc-shortcut-grid">{portalSections.filter(x=>x.id!=='beranda').map(({id,label,Icon})=><a key={id} href={'/portal/'+id}><Icon size={20}/><b>{label}</b><ArrowUpRight size={15}/></a>)}</div></div></div>
    <div className="sc-dashboard-tickers"><h2>Kripto</h2><div className="ticks">{coins.map((c,i)=><Ticker key={c} i={i}/>)}</div></div>
    <p className="note sc-device-notice">Keamanan akun: sesi, perangkat/browser, waktu aktivitas, dan perkiraan wilayah akses dicatat untuk mencegah penggunaan akun bersama. Lokasi bukan GPS.</p>
  </>}
  {section==='sinyal'&&<FreeSignals admin={user.role==='admin'}/>}
  {section==='kalender'&&<Calendar/>}
  {section==='prediksi'&&<Predictions user={user}/>}
  {(section==='golden'||section==='indikator')&&<GoldenTools section={section}/>}
  {section==='berita'&&<News/>}
  {section==='kalkulator'&&<ForexCalculator/>}
 </PortalShell>;
}
