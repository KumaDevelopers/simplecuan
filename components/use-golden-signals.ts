"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { evaluateGoldenSignals, summarizeGoldenSignals, GOLDEN_FRAMES, goldenStrategyVersion, candleLimit, defaultForexTargetProfile } from "../lib/golden-engine.mjs";
import { reconcileGoldBooks, goldBookConflictFrames } from "../lib/golden-book-direction.mjs";
import { readLiveHistory, mergeLiveHistory, liveHistorySnapshot } from "../lib/golden-live-history.mjs";
import { goldenWibDay, goldenDailyReport } from "../lib/golden-daily.mjs";
import { rememberGoldenNews } from "../lib/golden-news-protection.mjs";
import { buildMacroContext } from "../lib/fundamentals.mjs";
import { applyDollarTrend, measureDollarTrend } from "../lib/dollar-context.mjs";
import { GOLDEN_VERSION, readGoldenLedger, validateCosts } from "../lib/golden-display.mjs";
import { byId, frames as durations } from "../lib/instruments.mjs";
import type { Market } from "../lib/types";
import type { FundamentalSnapshot, GoldenCosts, GoldenReplayCheckpoint, GoldenReport, GoldenState, ForexTargetProfile } from "../lib/golden-types";
import { supportsGoldenMarket } from "../lib/golden-market-access.mjs";
import {goldScope,collectDays,appendDay,displayGoldHistory,storeGoldDays,type ArchivedDay} from "../lib/gold-history.mjs";
import { rebuildGoldDay } from "../lib/golden-session-archive.mjs";
import { goldHistoryDepth, sessionReplay } from "../lib/golden-session-replay.mjs";
import type { Bar } from "../lib/types";
import { fetchHistory } from "./use-market";

// One ledger per instrument + feed. The chart timeframe is intentionally absent.
const sessions = new Map<string, GoldenState>();
const frameSeconds = durations as Record<string, number>;
const empty = (key: string, market: Market, source: string): GoldenState => ({
  key, market, source, loading: true, refreshing: false, report: null, snapshot: null,
  frames: {}, newsSchedule: [], observations: [], dollarObservations: [], error: "", storageError: "", updatedAt: 0, signals: [], ledgerStartedAt: 0, costKey: "",
});
// All open markets share the same short-lived calendar request. A worker
// unmounting must not abort the request for the other markets.
let calendarCache: { at: number; snapshot: FundamentalSnapshot } | null = null;
let calendarRequest: Promise<FundamentalSnapshot> | null = null;
function sharedCalendar(): Promise<FundamentalSnapshot> {
  const now = Date.now()/1000;
  if(calendarCache && now-calendarCache.at<20 && calendarCache.snapshot.expiresAt>now) return Promise.resolve(calendarCache.snapshot);
  if(calendarRequest) return calendarRequest;
  calendarRequest=(async()=>{
    const response=await fetch("/api/fundamentals", {cache:"no-store",signal:AbortSignal.timeout(14000)});
    const payload=await response.json();
    if(!response.ok || !Array.isArray(payload.events) || !Number.isFinite(payload.observedAt)) throw new Error("Fundamental belum tersedia.");
    const snapshot=payload as FundamentalSnapshot;
    if(snapshot.status!=="unavailable")calendarCache={at:Date.now()/1000,snapshot};
    return snapshot;
  })().finally(()=>{calendarRequest=null;});
  return calendarRequest;
}
const storageKey = (key: string) => "azusa:" + GOLDEN_VERSION + ":ledger:" + key;
const historyKey = (key: string) => "azusa:" + GOLDEN_VERSION + ":live-history:" + key;
const replayKey = (key: string) => "azusa:" + goldenStrategyVersion(key.split(":")[0]) + ":sim:" + key;
const replayRetention = 90 * 86400;
const observationAt = <T extends { observedAt: number }>(items: T[], at: number): T | undefined =>
  [...items].reverse().find(item => item.observedAt <= at);

function savedReplay(state: GoldenState, costKey: string, asOf: number): GoldenReplayCheckpoint | undefined {
  // Keep earlier SIM keys intact for audit. Never seed a new engine with
  // a different version's outcomes. The LIVE ledger uses its own key.
  const raw=JSON.parse(localStorage.getItem(replayKey(state.key)) || "null");
  if(!raw || (raw.version!==goldenStrategyVersion(state.market.id) && raw.version!==GOLDEN_VERSION))return undefined;
  const ledger=readGoldenLedger({...raw,version:GOLDEN_VERSION},{market:state.market.id,source:state.source});
  if(!ledger || raw.costKey!==costKey || !Number.isFinite(raw.asOf) || raw.asOf>asOf ||
     !Number.isFinite(raw.startedAt) || raw.startedAt>raw.asOf)return undefined;
  return ledger.signals.every(s=>s.mode==="technical-replay" && s.version===goldenStrategyVersion(state.market.id) &&
    s.market===state.market.id && typeof s.lastEvaluatedAt==="number" && Number.isFinite(s.lastEvaluatedAt) &&
    s.createdAt<=raw.asOf && s.lastEvaluatedAt<=raw.asOf) ? raw : undefined;
}

function canAdvanceReplay(state: GoldenState, at: number) {
  return ["5m", "15m", "30m", "1h"].every(frame => {
    const feed = state.frames[frame];
    const last = feed?.bars.findLast(bar => bar.closed && (bar.end ?? bar.time + frameSeconds[frame]) <= at);
    return !feed?.error && last && (last.end ?? last.time + frameSeconds[frame]) >=
      Math.floor(at / frameSeconds[frame]) * frameSeconds[frame];
  });
}

export function useGoldenSignals(market: Market, provider: string, source: string, enabled: boolean, costs: GoldenCosts | null, forexTargetProfile: ForexTargetProfile = defaultForexTargetProfile(market)) {
  const selectedProvider = market.category === "Crypto" ? source === "OKX Spot" || provider === "okx" ? "okx" : "binance" : "auto";
  const expectedSource = market.category === "Crypto" ? selectedProvider === "okx" ? "OKX Spot" : "Binance Spot" : "biquote MT5";
  const supported = supportsGoldenMarket(market.id);
  const key = market.id + ":" + expectedSource;
  const [state, setState] = useState<GoldenState>(() => empty(key, market, expectedSource));
  const [refreshIndex, setRefreshIndex] = useState(0);
  const currentCosts = useRef(costs);
  currentCosts.current = costs;
  const costSignature = JSON.stringify(costs);
  const scope=market.id==="XAUUSD"?goldScope(expectedSource,costs):"";
  const [archive,setArchive]=useState<{scope:string;days:ArchivedDay[]}>();
  const [archiveError,setArchiveError]=useState("");
  const days=archive?.scope===scope?archive.days:undefined;
  const savedIds=useRef("");
  useEffect(()=>{
    if(!enabled||!scope)return;
    let cancelled=false;
    savedIds.current="";
    setArchiveError("");
    void (async()=>{
      const seed:ArchivedDay[]=[];
      const now=Date.now()/1000;
      try{
        const original=(await import("../lib/gold-sim-20261214.json")).default;
        if(goldScope(original.source,original.costs)===scope && original.asOf<=now)
          seed.push(original as unknown as ArchivedDay);
      }catch{if(!cancelled)setArchiveError("Arsip awal Gold belum dapat dimuat.");}
      // Carry over local candle imports and the latest checkpoint for each
      // completed day, without overwriting the original versioned ledgers.
      try{
        const prior:ArchivedDay[]=[];
        for(const name of Object.keys(localStorage)){
          const candles=name.startsWith("azusa:gold-candles:") && name.includes(":"+key+":");
          if(!candles && !(name.startsWith("azusa:")&&name.endsWith(":sim:"+key)))continue;
          try{
            const raw=JSON.parse(localStorage.getItem(name)||"null");
            if(candles){
              if(goldScope(raw.source,raw.costs)===scope&&!seed.some(d=>d.asOf===raw.asOf))
                seed.push(rebuildGoldDay(raw,expectedSource,currentCosts.current,now));
              continue;
            }
            if(!Number.isFinite(raw.asOf)||raw.asOf>now||goldScope(raw.source,JSON.parse(raw.costKey))!==scope)continue;
            const ledger=readGoldenLedger({...raw,version:GOLDEN_VERSION},{market:"XAUUSD",source:expectedSource});
            if(ledger)prior.push(...collectDays(ledger.signals,raw.asOf));
          }catch{continue;}
        }
        seed.push(...prior.sort((a,b)=>b.asOf-a.asOf));
      }catch{if(!cancelled)setArchiveError("Cadangan SIM lama tidak dapat dibaca.");}
      if(cancelled)return;
      try{
        const loaded=await storeGoldDays(scope,seed);
        if(!cancelled)setArchive({scope,days:loaded});
      }catch{
        if(cancelled)return;
        setArchive({scope,days:[...new Map([...seed].reverse().map(d=>[d.day,d])).values()]});
        setArchiveError("Penyimpanan browser tidak tersedia. Arsip SIM baru hanya tersimpan selama sesi ini.");
      }
    })();
    return ()=>{cancelled=true;};
  },[scope,key,expectedSource,enabled]);
  // The archive is a display layer, never part of LIVE or the simulator's input.
  useEffect(()=>{
    const report=state.replayReport;
    if(!scope||!days||!enabled||state.key!==key||!report||state.costKey!==costSignature)return;
    const updates=collectDays(report.signals,report.evaluatedAt).filter(d=>
      d.day===goldenWibDay(report.evaluatedAt) || !state.replaySession?.partial);
    const signature=JSON.stringify([scope,updates.map(d=>d.signals.map(s=>s.id))]);
    if(!updates.length||savedIds.current===signature)return;
    savedIds.current=signature;
    void storeGoldDays(scope,updates).then(loaded=>{
      if(savedIds.current===signature)setArchive({scope,days:loaded});
    }).catch(()=>{
      if(savedIds.current!==signature)return;
      const kept=new Map(days.map(d=>[d.day,d]));
      for(const d of updates)kept.set(d.day,appendDay(kept.get(d.day),d));
      setArchive({scope,days:[...kept.values()]});
      setArchiveError("Arsip SIM baru belum tersimpan permanen. Periksa ruang penyimpanan browser.");
    });
  },[scope,days,enabled,state,key,costSignature]);
  const profileSignature = market.category === "Forex" ? forexTargetProfile : "extended";

  useEffect(() => {
    if (!enabled || !supported) return;
    const controller = new AbortController();
    const { signal } = controller;
    let session = sessions.get(key);
    if (!session) {
      session = empty(key, market, expectedSource);
      try {
        const rawText = localStorage.getItem(storageKey(key));
        session.recoveryRaw = rawText || undefined;
        const raw = JSON.parse(rawText || "null");
        const saved = readGoldenLedger(raw, { market: market.id, source: expectedSource });
        if (saved) {
          session.signals = saved.signals;
          if (market.id === "XAUUSD") session.newsSchedule = rememberGoldenNews([], raw.newsSchedule, Date.now() / 1000);
          session.ledgerStartedAt = Number(saved.startedAt) || 0;
          session.recoveryRaw = undefined;
        } else if (rawText !== null) {
          session.reviewRequired = true;
          session.storageError = "Riwayat lokal tidak cocok atau rusak. Sinyal baru ditahan agar hasil lama tidak hilang; unduh riwayat untuk dipulihkan.";
        }
      } catch { session.reviewRequired = true; session.storageError = "Riwayat lokal tidak dapat dibaca. Sinyal baru ditahan dan catatan asli tidak ditimpa."; }
      // Restore completed outcomes from the independent browser archive only
      // when the primary ledger is readable. Never overwrite corrupt data.
      if (!session.reviewRequired) try {
        const archived = localStorage.getItem(historyKey(key));
        if (archived) {
          const identity = { market: market.id, source: expectedSource };
          const now = Date.now()/1000;
          const restored = mergeLiveHistory(session.signals, readLiveHistory(JSON.parse(archived), identity, now), identity, now);
          session.signals = restored.signals;
          if (restored.added) session.ledgerStartedAt = Math.min(session.ledgerStartedAt || now, ...restored.signals.map(s => s.createdAt));
        }
      } catch { session.storageError = "Cadangan hasil LIVE tidak dapat dibaca; catatan asli tidak ditimpa."; }
      sessions.set(key, session);
    }
    const current = session;
    current.loading = !current.updatedAt;
    let busy = false;
    let nextNewsAt = 0;
    let nextDollarAt = 0;
    let replayDirty = true;
    const extended: Record<string,Bar[]> = {};
    // Only SIM may use older execution bars. LIVE always uses fresh provider data.
    const cacheKey="azusa:gold-execution:"+key;
    let lastCacheMinute=0;
    if(market.id==="XAUUSD")try{
      const saved=JSON.parse(localStorage.getItem(cacheKey)??"null");
      for(const tf of ["1m","5m"])if(Array.isArray(saved?.[tf])){
        const rows=saved[tf].slice(-goldHistoryDepth[tf]).filter((b:Bar)=>b?.closed===true &&
          b.end===b.time+frameSeconds[tf] && b.end<=Date.now()/1000 && b.end>Date.now()/1000-4*86400 &&
          [b.time,b.open,b.high,b.low,b.close].every(Number.isFinite));
        if(rows.length)extended[tf]=rows;
      }
    }catch{ /* Fall back to the feed if the optional candle cache is missing. */ }
    let retryHistoryAt=0;
    const publish = () => { if (!signal.aborted) setState({ ...current, frames: { ...current.frames } }); };
    publish();

    async function tick() {
      if (busy || signal.aborted) return;
      busy = true;
      current.refreshing = true;
      publish();
      const now = Date.now() / 1000;
      const scanFrames = market.id === "XAUUSD" ? [...GOLDEN_FRAMES,"1m"] : GOLDEN_FRAMES;
      const needHistory=market.id==="XAUUSD" && now>=retryHistoryAt &&
        (!current.replayCheckpoint || current.replayCheckpoint.costKey!==JSON.stringify(currentCosts.current) ||
         now-current.replayCheckpoint.asOf>=10800);
      if(needHistory)retryHistoryAt=now+120;
      const dueFrames = scanFrames.filter((frame: string) => (needHistory && !!goldHistoryDepth[frame]) || !current.frames[frame] || current.frames[frame].nextCheckAt <= now);
      const tasks: Promise<void>[] = dueFrames.map(async (frame: string) => {
        try {
          const normal=candleLimit(market);
          const depth=needHistory ? (goldHistoryDepth[frame]??normal) : normal;
          const history = await fetchHistory(market, frame, selectedProvider, undefined, signal, depth).catch(error=>{
            if(depth===normal||signal.aborted)throw error;
            return fetchHistory(market,frame,selectedProvider,undefined,signal,normal);
          });
          if (signal.aborted) return;
          if (history.stale || history.source !== expectedSource || history.observation) throw new Error("Feed timeframe tidak segar atau sumber tidak cocok.");
          if(market.id==="XAUUSD" && goldHistoryDepth[frame]){
            const merged=new Map((extended[frame]??[]).map(b=>[b.time,b]));
            for(const b of history.bars)merged.set(b.time,b);
            // Some feeds silently return fewer rows than requested.
            // Page backwards without replacing newer candles or LIVE data.
            if(needHistory && frame==="5m" && history.bars.length){
              const start=Math.floor(now/86400)*86400;
              for(let page=0;page<2;page++){
                const known=[...merged.values()];
                if(known.filter(b=>b.closed && (b.end??b.time+300)<=start).length>=55)break;
                const before=Math.min(...known.map(b=>b.time));
                const past=await fetchHistory(market,frame,selectedProvider,before,signal,normal).catch(()=>null);
                if(signal.aborted)return;
                if(!past||past.source!==expectedSource||past.stale||past.observation)break;
                const older=past.bars.filter(b=>b.closed&&b.time<before);
                if(!older.length)break;
                for(const b of older)merged.set(b.time,b);
              }
            }
            extended[frame]=[...merged.values()].sort((a,b)=>a.time-b.time).slice(-goldHistoryDepth[frame]);
          }
          const bars = history.bars.slice(-candleLimit(market));
          const last = bars.at(-1);
          if (!last) throw new Error("Candle belum tersedia.");
          const observedAt = Date.now() / 1000;
          const latestEnd = last.end ?? last.time + frameSeconds[frame];
          const stale = latestEnd < observedAt - frameSeconds[frame] * 1.5 - 90;
          current.frames[frame] = {
            bars, source: history.source, checkedAt: observedAt,
            // XAU M1 and M5 are price/limit evidence. Poll both at the
            // regular 15 s cadence even before a pending exists; do not
            // wait for a forming M5 to close to refresh its current price.
            nextCheckAt: stale ? observedAt + 60 : market.id === "XAUUSD" && (frame === "1m" || frame === "5m") ? Math.max(now + 15, observedAt) : Math.max(observedAt + 15, Math.min(latestEnd + 2, observedAt + frameSeconds[frame])),
            error: stale ? "Data belum mencapai periode terbaru; sinyal baru ditahan." : undefined,
          };
        } catch (error) {
          if (!signal.aborted) current.frames[frame] = { bars: current.frames[frame]?.bars ?? [], source: expectedSource, checkedAt: now, nextCheckAt: now + 45,
            error: error instanceof Error ? error.message : "Timeframe tidak tersedia." };
        }
      });
      if (now >= nextNewsAt) tasks.push((async () => {
        nextNewsAt = now + 30;
        try {
          const snapshot = await sharedCalendar();
          if (signal.aborted) return;
          current.snapshot = snapshot;
          if (market.id === "XAUUSD") {
            const at = Date.now() / 1000;
            const windows = buildMacroContext(snapshot, at, market).entryBlackouts;
            const updated = rememberGoldenNews(current.newsSchedule, windows, at);
            if (JSON.stringify(updated) !== JSON.stringify(current.newsSchedule)) replayDirty = true;
            current.newsSchedule = updated;
          }
          const index = current.observations.findIndex(item => item.observedAt === snapshot.observedAt);
          if (index < 0) current.observations.push(snapshot);
          else current.observations[index] = snapshot;
          current.observations = current.observations.sort((a, b) => a.observedAt - b.observedAt).slice(-256);
        } catch {
          if (!signal.aborted) {
            const failedAt = Date.now() / 1000;
            current.snapshot = {
              provider: "unavailable", status: "unavailable", observedAt: failedAt, expiresAt: failedAt,
              events: current.snapshot?.events ?? [], reason: "Koneksi fundamental gagal. Sinyal baru ditahan sampai data pulih.",
              coverage: { from: failedAt, to: failedAt, complete: false },
            };
            current.observations.push(current.snapshot);
            current.observations = current.observations.slice(-256);
          }
        }
      })());
      if (market.id === "XAUUSD" && now >= nextDollarAt) tasks.push((async () => {
        nextDollarAt = now + 60;
        try {
          const history = await fetchHistory(byId.DXY, "1h", "auto", undefined,
            AbortSignal.any([signal, AbortSignal.timeout(10000)]), 48);
          if (history.stale || history.source !== "biquote MT5" || history.observation) throw new Error("DXY belum segar.");
          if (signal.aborted) return;
          const observedAt = Date.now() / 1000;
          const trend = measureDollarTrend(history.bars, observedAt);
          current.dollarObservations = [...current.dollarObservations, trend].slice(-256);
          if (trend.status === "ready" && trend.closedAt !== null) {
            nextDollarAt = Math.max(observedAt + 30, trend.closedAt + 3600 + 5);
          }
        } catch {
          if (!signal.aborted) current.dollarObservations = [
            ...current.dollarObservations, measureDollarTrend([], Date.now() / 1000),
          ].slice(-256);
        }
      })());
      // Each promise handles its own failure, so a missing W1 never hides M5 coverage.
      await Promise.allSettled(tasks);
      if (signal.aborted) { busy = false; return; }
      try {
        const asOf = Date.now() / 1000;
        const activeCosts = currentCosts.current;
        if (!validateCosts(activeCosts)) throw new Error("Isi asumsi biaya sebelum mengaktifkan sinyal.");
        const macroAt = (at: number, instrument: Market | string) => {
          const snapshot = observationAt(current.observations, at);
          const calendar = buildMacroContext(snapshot ?? null, at, instrument);
          const context = market.id === "XAUUSD" ? applyDollarTrend(calendar, observationAt(current.dollarObservations, at), at) : calendar;
          return current.reviewRequired ? { ...context, calendarDecision: undefined, allowNewSignals: false, blocked: true, reason: current.storageError } : context;
        };
        const frames = Object.fromEntries(scanFrames.map(frame => [frame, current.frames[frame]?.bars ?? []]));
        // Another tab can have recorded a result while this worker awaited
        // market data. Merge stored completed observations before evaluation.
        if (!current.reviewRequired) {
          const identity = {market:market.id,source:expectedSource};
          for (const name of [storageKey(key),historyKey(key)]) try {
            const raw = localStorage.getItem(name);
            if (!raw) continue;
            const restored = mergeLiveHistory(current.signals, readLiveHistory(JSON.parse(raw),identity,asOf), identity, asOf);
            if(restored.added) {
              current.signals = restored.signals;
              current.ledgerStartedAt = Math.min(current.ledgerStartedAt || asOf,...restored.signals.map(s=>s.createdAt));
            }
          } catch { /* Invalid archived rows are not imported. */ }
        }
        const result = evaluateGoldenSignals({ market, frames,
          frameAvailability: Object.fromEntries(scanFrames.map((frame: string) => [frame, {
            available: Boolean(current.frames[frame] && !current.frames[frame].error),
            reason: current.frames[frame]?.error ?? null, checkedAt: current.frames[frame]?.checkedAt ?? 0,
          }])), asOf, macroAt, previousSignals: current.signals, costs: activeCosts, mode: "live", options: {forexTargetProfile:profileSignature, newsSchedule:current.newsSchedule, goldFlexibleRoutes: true, btcFlexibleRoutes: true, limitEntryOffsetPolicy: true, goldM5ReverseOnActivation: false, expand: true, trendGuard: true, goldM15ReverseOnActivation: true, goldM30ReverseOnActivation: true, goldH1ReverseOnActivation: true, nonGoldProtection: true, goldAdaptiveDirection: true, wibSessionPolicy: true} }) as unknown as GoldenReport;
        current.report = result;
        const activeCostKey = JSON.stringify(activeCosts);
        if(market.id==="XAUUSD" && extended["1m"]?.length && extended["5m"]?.length &&
           Math.floor(asOf/60)>lastCacheMinute){
          lastCacheMinute=Math.floor(asOf/60);
          try{
            localStorage.setItem(cacheKey,JSON.stringify(Object.fromEntries(["1m","5m"].map(tf=>
              [tf,extended[tf].filter(b=>b.closed && b.end && b.end<=asOf)]))));
          }catch{ /* Checkpoint storage has priority over this optional cache. */ }
        }
        if (replayDirty || dueFrames.length > 0 || !current.replayReport ||
            goldBookConflictFrames(result.signals, current.replayReport?.signals ?? []).length > 0) {
          const gold = market.id === "XAUUSD";
          const replayAt = gold ? Math.floor(asOf) : asOf;
          let checkpoint = gold && current.replayCheckpoint?.costKey === activeCostKey ? current.replayCheckpoint : undefined;
          if (gold) try {
            const stored = savedReplay(current, activeCostKey, replayAt);
            if (stored && (!checkpoint || stored.asOf > checkpoint.asOf)) checkpoint = stored;
          } catch { current.replayStorageError = "Riwayat SIM tersimpan tidak dapat dibaca."; }
          const canAdvance = gold && canAdvanceReplay(current, replayAt);
          const replayAsOf = checkpoint && !canAdvance ? checkpoint.asOf : replayAt;
          const replayInput:Parameters<typeof evaluateGoldenSignals>[0]={
            market, frames, asOf: replayAsOf, costs: activeCosts, mode: "technical-replay",
            previousSignals: checkpoint?.signals,
            options: { forexTargetProfile: profileSignature, newsSchedule: current.newsSchedule, replayFrom: checkpoint?.asOf, goldFlexibleRoutes: true, btcFlexibleRoutes: true, limitEntryOffsetPolicy: true, goldM5ReverseOnActivation: false, expand: true, trendGuard: true, goldM15ReverseOnActivation: true, goldM30ReverseOnActivation: true, goldH1ReverseOnActivation: true, nonGoldProtection: true, goldAdaptiveDirection: true, wibSessionPolicy: true },
            frameAvailability: Object.fromEntries(scanFrames.map(frame => [frame, {
              available: Boolean(frames[frame].length), reason: current.frames[frame]?.error ?? null,
            }])),
          };
          // Replay the missing session prefix separately from the live feed.
          // A saved checkpoint always takes precedence over a cold replay.
          // During the Gold maintenance gap M5 can be stale while historical
          // candles remain usable for SIM. Never advance an existing checkpoint on stale feeds.
          const restore=gold && (!checkpoint || (canAdvance && replayAsOf-checkpoint.asOf>=10800));
          const sessionFrames={...frames,...extended};
          const rebuilt=restore?sessionReplay({...replayInput,frames:sessionFrames}):null;
          const replay=rebuilt?.report??evaluateGoldenSignals(replayInput);
          const start=Math.floor(replayAsOf/86400)*86400;
          const warmupOk=!!checkpoint||sessionFrames["5m"]?.filter(b=>b.closed && (b.end??b.time+300)<=start).length>=55;
          if(gold && checkpoint && canAdvance && !rebuilt && current.replaySession?.partial)
            current.replaySession=undefined;
          if(gold && rebuilt){
            current.replaySession={steps:rebuilt.steps,partial:!warmupOk || !canAdvance || !sessionFrames["1m"]?.some(b=>b.closed && b.time>=start && b.time<start+10800),asOf:replayAsOf};
          }
          if (gold && canAdvance && !current.reviewRequired) {
            const at = replay.evaluatedAt;
            const resolved = reconcileGoldBooks({ live: result.signals, replay: replay.signals, feeds: current.frames, at, ready: true });
            if (resolved.decisions.length) {
              result.signals = resolved.live;
              replay.signals = resolved.replay;
              for (const [report, mode] of [[result, "live"], [replay, "technical-replay"]] as const) {
                report.warnings = [...(report.warnings ?? []), "Konflik Gold satu timeframe: pilihan arah mengikuti dominasi candle terkonfirmasi tanpa reverse M5; posisi lawan diselesaikan secara forward berdasarkan candle dan harga teramati; SIM yang direkonsiliasi bukan backtest independen."];
                report.metrics = summarizeGoldenSignals(report.signals, mode);
                report.daily = goldenDailyReport(report.signals, report.evaluatedAt, summarizeGoldenSignals, mode, GOLDEN_FRAMES, report.coverage);
              }
            }
          }
          current.replayReport = replay;
          current.replayCheckpoint = checkpoint;
          if (canAdvance && warmupOk) {
            const stored: GoldenReplayCheckpoint = {
              startedAt: checkpoint?.startedAt ?? replay.evaluatedAt,
              asOf: replay.evaluatedAt,
              costKey: activeCostKey,
              signals: replay.signals.filter(item => item.status === "active" || item.status === "pending" ||
                (item.resolvedAt ?? item.createdAt) >= replay.evaluatedAt - replayRetention),
            };
            current.replayCheckpoint = stored;
            try {
              localStorage.setItem(replayKey(key), JSON.stringify({
                ...stored, version: GOLDEN_VERSION, market: market.id, source: expectedSource,
              }));
              current.replayStorageError = "";
            } catch { current.replayStorageError = "Riwayat SIM hanya tersimpan selama sesi ini."; }
          }
        }
        replayDirty=false;
        current.signals = result.signals;
        const m5 = current.frames["5m"];
        if (m5 && !m5.error && result.signals.some(signal => signal.status === "pending")) {
          m5.nextCheckAt = Math.min(m5.nextCheckAt, m5.checkedAt + (market.id === "XAUUSD" ? 15 : 30));
        }
        current.error = "";
        current.updatedAt = asOf;
        current.costKey = activeCostKey;
        if (!current.ledgerStartedAt) current.ledgerStartedAt = asOf;
        if (!current.reviewRequired) try {
          const identity = { market: market.id, source: expectedSource };
          localStorage.setItem(storageKey(key), JSON.stringify({ version: GOLDEN_VERSION, market: market.id, source: expectedSource,
            startedAt: current.ledgerStartedAt, updatedAt: asOf, newsSchedule: current.newsSchedule, signals: current.signals }));
          current.storageError = "";
          // A failed backup must not prevent normal primary persistence.
          try {
            const oldArchive = localStorage.getItem(historyKey(key));
            if (oldArchive) readLiveHistory(JSON.parse(oldArchive), identity, asOf);
            localStorage.setItem(historyKey(key), JSON.stringify(liveHistorySnapshot(current.signals, identity, asOf)));
          } catch { current.storageError = "Ledger utama tersimpan, tetapi cadangan LIVE gagal. Unduh ledger JSON."; }
        } catch { current.storageError = "Ledger belum tersimpan di browser. Unduh ledger untuk menyimpan hasil sesi ini."; }
      } catch (error) {
        current.error = error instanceof Error ? error.message : "Mesin sinyal belum dapat dievaluasi.";
      }
      current.loading = false;
      current.refreshing = false;
      busy = false;
      publish();
    }
    // Offset startup polls by instrument to avoid launching every open tab's
    // history requests on the same tick. No change to the per-frame candle cap.
    const delay = [...market.id].reduce((sum,c)=>sum+c.charCodeAt(0)*97,0)%3500;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start=setTimeout(()=>{if(!signal.aborted){void tick();timer=setInterval(()=>void tick(),15000);}},delay);
    const resume = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      clearTimeout(start);
      if (timer !== undefined) clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
    // Frame selection is intentionally not an effect dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, supported, selectedProvider, refreshIndex, costSignature, profileSignature]);

  const refresh = useCallback(() => {
    const entry = sessions.get(key);
    if (entry) for (const value of Object.values(entry.frames)) value.nextCheckAt = 0;
    setRefreshIndex(value => value + 1);
  }, [key]);
  const restoreHistory = useCallback((raw: unknown): string => {
    const entry = sessions.get(key);
    if (!entry || !entry.report || entry.reviewRequired) throw new Error("Ledger belum siap atau membutuhkan pemeriksaan; unduh catatan asli terlebih dahulu.");
    const at = Date.now()/1000;
    const identity = {market:market.id, source:expectedSource};
    const original = readLiveHistory(raw, identity, at);
    if (!original.length) return "File tidak memuat hasil LIVE selesai. SIM tidak diubah menjadi LIVE.";
    let existing = entry.signals;
    for (const name of [storageKey(key),historyKey(key)]) {
      const stored = localStorage.getItem(name);
      if (stored) existing = mergeLiveHistory(existing, readLiveHistory(JSON.parse(stored),identity,at),identity,at).signals;
    }
    const restored = mergeLiveHistory(existing, original, identity, at);
    if (!restored.added && existing.length===entry.signals.length && existing.every((item,i)=>item===entry.signals[i])) return "Semua ID hasil tersebut sudah tercatat. Tidak ada riwayat yang ditimpa.";
    // Persist both copies before publishing the recovered data. A failed
    // write must not be presented as successful recovery.
    const backup = localStorage.getItem(historyKey(key));
    if (backup) readLiveHistory(JSON.parse(backup), identity, at);
    const startedAt = Math.min(entry.ledgerStartedAt || at, ...restored.signals.map(s=>s.createdAt));
    localStorage.setItem(historyKey(key), JSON.stringify(liveHistorySnapshot(restored.signals, identity, at)));
    localStorage.setItem(storageKey(key), JSON.stringify({version:GOLDEN_VERSION,...identity,startedAt,updatedAt:at,newsSchedule:entry.newsSchedule,signals:restored.signals}));
    entry.signals = restored.signals;
    entry.ledgerStartedAt = startedAt;
    entry.report = {...entry.report, signals:entry.signals, metrics:summarizeGoldenSignals(entry.signals, "live"),
      daily:goldenDailyReport(entry.signals, at, summarizeGoldenSignals, "live", GOLDEN_FRAMES, entry.report.coverage)};
    setState({...entry, frames:{...entry.frames}});
    return `${restored.added} hasil LIVE asli dipulihkan. Hasil terminal yang sudah ada tidak ditimpa.`;
  }, [key, market.id, expectedSource]);
  const fallback=useMemo(()=>empty(key,market,expectedSource),[key,market,expectedSource]);
  const current = state.key === key ? state : sessions.get(key) ?? fallback;
  const context = useMemo(() => {
    const at = Date.now() / 1000;
    const calendar = buildMacroContext(current.snapshot, at, market);
    const macro = market.id === "XAUUSD" ? applyDollarTrend(calendar, observationAt(current.dollarObservations, at), at) : calendar;
    return current.reviewRequired ? { ...macro, allowNewSignals: false, blocked: true, reason: current.storageError } : macro;
  }, [current.snapshot, current.dollarObservations, current.updatedAt, current.reviewRequired, current.storageError, market]);
  const replayReport=useMemo(()=>enabled && days?.length ? displayGoldHistory(current.costKey===costSignature ? current.replayReport:null,days) : current.replayReport,[enabled,days,current.replayReport,current.costKey,costSignature]);
  return useMemo(()=>({ ...current, replayReport, archivedDays:days?.length??0, archiveError, enabled, supported, context, refresh, restoreHistory, forexTargetProfile:profileSignature }),[current,replayReport,days,archiveError,enabled,supported,context,refresh,restoreHistory,profileSignature]);
}

export function emptyGoldenView(market: Market, source: string, enabled: boolean, forexTargetProfile: ForexTargetProfile = defaultForexTargetProfile(market)): ReturnType<typeof useGoldenSignals> {
  const base=empty(market.id+":"+source,market,source);
  return {...base,replayReport:base.replayReport,archivedDays:0,archiveError:"",enabled,supported:supportsGoldenMarket(market.id),context:buildMacroContext(null,Date.now()/1000,market),refresh:()=>{},restoreHistory:(_raw:unknown)=>{throw new Error("Ledger belum siap.");},forexTargetProfile};
}
