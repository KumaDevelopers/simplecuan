"use client";
import SignalHistory from "./sc-signal-history";
import {goldDisplayReplay} from "../lib/gold-shared-history.mjs";
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,Sparkles,RefreshCw,ChevronLeft,ChevronRight} from 'lucide-react';
import {verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {byId} from '../lib/instruments.mjs';
import {defaultForexTargetProfile,GOLDEN_RELEASE} from '../lib/golden-engine.mjs';
import {goldBookConflictFrames,goldBookVisible} from '../lib/golden-book-direction.mjs';
import {GOLDEN_LABELS,isGoldenOutcome,isOpenGoldenSignal,visibleGoldenSignals,displayedGoldenCounterparts,validateCosts,goldenCutLabel} from '../lib/golden-display.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {goldOnePipStats,goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import type {GoldenCosts,GoldenSignal,ForexTargetProfile} from '../lib/golden-types';
import {usePersisted} from './use-persisted';
import {MarketTabFeeds,useMarketTabsFeed} from './market-tabs';
import {GoldenTabWorkers,useGoldenTabs} from './golden-tabs';
import {useGoldenVisibilityClock,goldenRecentAsOf,recentGoldenSignals} from './golden-panels';
import {formatDate,SignalResult} from './sc-shared';
const tabs=verifiedGoldenMarkets.map(symbol=>({symbol,frame:'15m'}));
const frames=['5m','15m','30m','1h','4h','1d','1w'];
const states:Record<string,string>={pending:'Pending',active:'Aktif',tp:'TP',sl:'SL',cancelled:'Cancel',expired:'Expired',unresolved:'Belum lengkap'};
function GoldenCard({signal,pair}:{signal:GoldenSignal;pair:string}){
 const market=byId[pair],result=goldenRealizedAmount(signal,market),status=signal.status==='cut'?goldenCutLabel(signal):states[signal.status]??signal.status;
 const number=(value:number)=>Number.isFinite(value)?value.toFixed(market.precision):'—';
 return <div className="sc-golden-card"><div className="sc-golden-card-head"><b>{pair} <span className={signal.side==='buy'?'plus':'minus'}>{signal.side.toUpperCase()}</span></b><span className="sc-golden-status" data-status={signal.status}>{status}</span></div><small>{GOLDEN_LABELS[signal.timeframe]??signal.timeframe} · {formatDate(signal.createdAt*1000)} WIB{signal.version ? " · v"+signal.version : ""}</small><dl className="sc-levels">{([['Entry',signal.entry],['TP',signal.tp],['SL',signal.trailingStop?.price??signal.sl]] as const).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{number(value)}</dd></div>)}</dl><div className="sc-golden-card-foot"><span>{signal.mode==='technical-replay'?(signal.historyOrigin?'SIM · Arsip':'SIM'):'LIVE'}</span>{result&&isGoldenOutcome(signal)&&<SignalResult value={result.value} unit={result.unit}/>}</div>{!!signal.reasons?.length&&<details className="sc-trade-why"><summary>Alasan entry</summary><ul>{signal.reasons.map((r,i)=><li key={i}>{r}</li>)}</ul></details>}</div>;
}
export default function GoldenPage(){
 const [pair,setPair]=useState<string>('XAUUSD'),[mode,setMode]=useState<'live'|'sim'>('live'),[frame,setFrame]=useState('all'),[status,setStatus]=useState('all'),[page,setPage]=useState(0);
 const [provider,setProvider]=useState('auto'),[prefsReady,setPrefsReady]=useState(false);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('azusa:workspace-v1')??'null');if(['auto','okx','binance'].includes(saved?.provider))setProvider(saved.provider)}catch{/* use default provider */}setPrefsReady(true)},[]);
 const [enabled,setEnabled,enabledReady]=usePersisted('golden-moment-enabled-v3',true);
 const [costs,setCosts,costsReady]=usePersisted<Record<string,GoldenCosts>>('golden-moment-costs-v3',{});
 const [profiles,,profilesReady]=usePersisted<Record<string,ForexTargetProfile>>('golden-forex-target-profile-v1',{});
 const market=byId[pair];
 const ready=prefsReady&&enabledReady&&costsReady&&profilesReady;
 const {store:feedStore,state:feed}=useMarketTabsFeed({symbol:pair,frame:'15m'},provider);
 const {store,state}=useGoldenTabs(market,feed.source,ready&&enabled,profiles[pair]??defaultForexTargetProfile(market));
 const initCosts=useCallback((id:string,value:GoldenCosts)=>setCosts(old=>validateCosts(old[id])?old:{...old,[id]:value}),[setCosts]);
 const asOf=goldenRecentAsOf(state);
 const blocked=useMemo(()=>goldBookConflictFrames(state.signals,state.replayReport?.signals??[]),[state.signals,state.replayReport]);
 const live=useMemo(()=>goldBookVisible(visibleGoldenSignals(state.signals,asOf),blocked),[state.signals,asOf,blocked]);
 const sim=useMemo(()=>{const all=goldDisplayReplay(state),matches=displayedGoldenCounterparts(state.signals,all);return recentGoldenSignals(goldBookVisible(visibleGoldenSignals(all.filter(s=>!matches.has(s.id)),asOf),blocked),asOf)},[state.market.id,state.signals,state.replayReport,state.previousGoldSim,state.goldSimArchives,state.goldRecoveryBooks,blocked,asOf]);
 const rows=(mode==='live'?live:sim).filter(s=>(!s.market||s.market===pair)&&(frame==='all'||s.timeframe===frame)&&(status==='all'||(status==='open'?isOpenGoldenSignal(s):isGoldenOutcome(s)))).sort((a,b)=>(b.resolvedAt??b.createdAt)-(a.resolvedAt??a.createdAt));
 const daily=(mode==='live'?state.report:state.replayReport)?.daily;
 const today=daily?.days[goldenWibDay(asOf)??''];
 const outcomes=today?.outcomes;
 const strict=pair==="XAUUSD"?goldOnePipStats((mode==="live"?state.signals:state.replayReport?.signals??[]).filter(s=>goldenWibDay(s.resolvedAt??0)===goldenWibDay(asOf))):null;
 const size=8,pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,pages-1);
 return <section id="golden" className="sc-golden-page"><MarketTabFeeds tabs={tabs} provider={provider} store={feedStore} enabled={ready&&enabled}/><GoldenTabWorkers tabs={tabs} provider={provider} feedStore={feedStore} store={store} enabled={ready&&enabled} costs={costs} profiles={profiles} onInitialCosts={initCosts}/>
 <div className="sc-feature-head"><div><h2><Sparkles/>Azusa Golden</h2><small>Gold & Bitcoin · M5–W1 · v{GOLDEN_RELEASE}</small></div><a className="outline sc-compact-button" href={'/chart?signals&symbol='+pair+'&tf=15m'}>Buka chart <ArrowUpRight size={16}/></a></div>
 <div className="sc-golden-pairs">{verifiedGoldenMarkets.map(id=><button key={id} aria-pressed={pair===id} onClick={()=>{setPair(id);setPage(0)}}><span className={'sc-pair-icon '+(id==='XAUUSD'?'gold':'bitcoin')}>{id==='XAUUSD'?'Au':'₿'}</span><span><b>{id}</b><small>{id==='XAUUSD'?'Gold':'Bitcoin'}</small></span></button>)}</div>
 <SignalHistory key={state.key} state={state}/>
 <div className="sc-golden-toolbar"><div className="sc-chip-row"><button aria-pressed={mode==='live'} onClick={()=>{setMode('live');setPage(0)}}>LIVE ({live.length})</button><button aria-pressed={mode==='sim'} onClick={()=>{setMode('sim');setPage(0)}}>SIM ({sim.length})</button></div><div className="sc-golden-actions"><button className="outline sc-compact-button" onClick={()=>setEnabled(!enabled)}>{enabled?'Jeda':'Aktifkan'}</button><button className="outline sc-compact-button" aria-label="Perbarui sinyal" disabled={!enabled||state.refreshing} onClick={state.refresh}><RefreshCw size={16}/></button></div></div>
 {today&&outcomes&&<div className="sc-goal-strip" aria-label="Statistik harian WIB">
 <span><small>{mode.toUpperCase()} hari ini · WIB</small><b>{today.issued.totalSignals} / {pair==='XAUUSD'?5:1} sinyal</b></span>
 <span><small>Terisi · selesai</small><b>{today.fills} · {outcomes.closed}</b></span>
 <span><small>Target 5 TP · maks. 2 SL</small><b>{outcomes.takeProfits} TP · {outcomes.stopLosses} SL</b></span>
 <span><small>Cut profit · cut loss</small><b>{outcomes.cutProfits} · {outcomes.cutLosses}</b></span>
 <span><small>Winrate · target ≥70%</small><b className={outcomes.winRate==null?'':outcomes.winRate>=70?'plus':'minus'}>{outcomes.winRate==null?'—':outcomes.winRate.toLocaleString('id-ID',{maximumFractionDigits:2})+'%'}</b></span>
 {strict&&<small>Profit ≥1 pip {strict.wins}/{strict.closed} ({strict.rate.toFixed(2)}%) · Hampir impas {strict.nearFlat}. Semua posisi selesai tetap dihitung.</small>}
 <small>Semua timeframe · {pair==='XAUUSD'&&'Statistik engine aktif, tanpa arsip pemulihan. '}Hasil berdasarkan waktu posisi selesai. Cut profit dihitung menang, cut loss dihitung kalah. Jumlah terbit termasuk limit yang batal.</small>
 </div>}
 <div className="sc-news-controls"><select aria-label="Timeframe" value={frame} onChange={e=>{setFrame(e.target.value);setPage(0)}}><option value="all">Semua timeframe</option>{frames.map(tf=><option key={tf} value={tf}>{GOLDEN_LABELS[tf]??tf}</option>)}</select><select aria-label="Status sinyal" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="all">Semua status</option><option value="open">Pending & aktif</option><option value="closed">Hasil selesai</option></select></div>
 <div className="sc-feed-notice"><span className={'sc-feed-dot '+(enabled&&!state.error?'is-on':'')}/>{!enabled?'Scanner dijeda':state.error?state.error:state.loading?'Memuat candle & kalender…':state.refreshing?'Memperbarui sinyal…':'Server · '+state.source+' · #'+state.revision}{state.updatedAt>0&&<small> · {formatDate(state.updatedAt*1000)} WIB</small>}</div>
 {state.storageError&&<p className="sc-feed-notice" role="alert">{state.storageError}</p>}
 {rows.length>0?<div className="sc-golden-grid">{rows.slice(current*size,(current+1)*size).map(s=><GoldenCard key={s.id} signal={s} pair={pair}/>)}</div>:<div className="panel sc-feed-empty">{!enabled?'Aktifkan scanner untuk membaca sinyal.':state.loading?'Menunggu data pasar…':state.error?'Belum dapat membaca feed. Coba perbarui.':'Belum ada sinyal yang cocok dengan filter ini.'}</div>}
 {rows.length>size&&<div className="sc-list-pagination"><small>{rows.length} sinyal</small><div><button aria-label="Sebelumnya" disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><span>{current+1} / {pages}</span><button aria-label="Berikutnya" disabled={current+1>=pages} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></div></div>}
 <p className="note sc-feed-updated">LIVE: observasi virtual di browser ini. SIM: replay teknikal 7 hari, bukan hasil LIVE. Scanner berjalan saat portal atau chart dibuka.</p></section>;
}
