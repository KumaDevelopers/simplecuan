"use client";

import { useEffect, useRef, useState } from "react";
import { Calculator, RotateCw } from "lucide-react";
import { contract, instruments, positionEstimate, priceLevels, readDecimal, riskSize } from "../lib/forex-calculator.mjs";
import { formatDate, siteRequest } from "./sc-shared";

type Quote = { price: number; observedAt: number; currency: string; source: string; closed: boolean; stale: boolean };
type Direction = "BUY" | "SELL";

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + " " + currency;
const decimal = (value: number, digits = 1) =>
  value.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export default function ForexCalculator() {
  const [mode, setMode] = useState<"position" | "lots">("position");
  const [symbol, setSymbol] = useState("XAUUSD");
  const [direction, setDirection] = useState<Direction>("BUY");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [entry, setEntry] = useState("");
  const [tp, setTp] = useState("");
  const [sl, setSl] = useState("");
  const [volume, setVolume] = useState("0,01");
  const [balance, setBalance] = useState("1000");
  const [percent, setPercent] = useState("1");
  const [riskStop, setRiskStop] = useState("50");
  const [pipOverride, setPipOverride] = useState<string | null>(null);
  const requestId = useRef(0);
  const spec = contract(symbol);
  const entryPrice = readDecimal(entry);
  const target = readDecimal(tp);
  const stop = readDecimal(sl);
  const lots = readDecimal(volume);
  const estimate = positionEstimate(symbol, direction, entryPrice, target, stop, lots);
  const sizing = riskSize(symbol, readDecimal(balance), readDecimal(percent), readDecimal(riskStop), pipOverride === null ? undefined : readDecimal(pipOverride));
  const defaultLevels = priceLevels(symbol, direction, entryPrice);
  const targetDistance = Number.isFinite(entryPrice) && Number.isFinite(target) ? Math.abs(target - entryPrice) / spec.pip : null;
  const stopDistance = Number.isFinite(entryPrice) && Number.isFinite(stop) ? Math.abs(stop - entryPrice) / spec.pip : null;

  async function refresh() {
    const id = ++requestId.current;
    setBusy(true);
    setError("");
    try {
      const next = await siteRequest<Quote>("/api/harga-kalkulator?symbol=" + symbol);
      if (id !== requestId.current) return;
      setQuote(next);
    } catch (error) {
      if (id === requestId.current) setError((error as Error).message);
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }

  useEffect(() => {
    setQuote(null);
    void refresh();
    return () => { requestId.current++; };
  }, [symbol]);

  useEffect(() => {
    if (!quote || entry) return;
    const price = Number(quote.price.toFixed(spec.decimals));
    const levels = priceLevels(symbol, direction, price);
    setEntry(String(price));
    setTp(previous => previous || levels.tp);
    setSl(previous => previous || levels.sl);
  }, [quote]);

  function updateEntry(value: string) {
    const levels = priceLevels(symbol, direction, readDecimal(value));
    setEntry(value);
    if (!tp || readDecimal(tp) === Number(defaultLevels.tp)) setTp(levels.tp);
    if (!sl || readDecimal(sl) === Number(defaultLevels.sl)) setSl(levels.sl);
  }

  function updateDirection(next: Direction) {
    if (next === direction) return;
    setDirection(next);
    const defaults = priceLevels(symbol, next, entryPrice);
    const reflect = (value: number, fallback: string) => {
      const mirror = entryPrice * 2 - value;
      return Number.isFinite(mirror) && mirror > 0 ? String(Number(mirror.toFixed(spec.decimals))) : fallback;
    };
    setTp(reflect(target, defaults.tp));
    setSl(reflect(stop, defaults.sl));
  }

  const wrongOrder = [entryPrice,target,stop,lots].every(v => Number.isFinite(v) && v > 0) && !estimate;
  return <section id="kalkulator">
    <h2><Calculator/>Kalkulator forex</h2>
    <div className="row filters sc-calculator-tabs" aria-label="Jenis kalkulator">
      <button type="button" aria-pressed={mode === "position"} onClick={() => setMode("position")}>Profit &amp; risiko</button>
      <button type="button" aria-pressed={mode === "lots"} onClick={() => setMode("lots")}>Ukuran lot</button>
    </div>
    <div className="sc-forex-grid">
      <div className="panel sc-forex-inputs">
        {mode === "position" && <div className="sc-quote">
          <div className="row"><div><small>Harga pasar terakhir</small>
            <strong>{quote ? decimal(quote.price, spec.decimals) + " " + spec.currency : "—"}</strong></div>
            <button type="button" className="outline" onClick={refresh} disabled={busy}>
              <RotateCw size={15}/> {busy ? "Memuat…" : "Perbarui"}
            </button>
          </div>
          {quote && <small>{formatDate(quote.observedAt)} WIB{quote.closed ? " · Pasar tutup" : quote.stale ? " · Harga tertunda" : ""}</small>}
          {error && <p role="status" className="sc-error">{error}</p>}
        </div>}
        <div className="fields">
          <label>Instrumen<select value={symbol} onChange={event => {
            requestId.current++;
            setSymbol(event.target.value);
            setQuote(null);
            setPipOverride(null);
            setEntry("");
            setTp("");
            setSl("");
          }}>{instruments.map(instrument => <option key={instrument}>{instrument}</option>)}</select></label>
          {mode === "position" ? <>
            <label>Arah posisi<select value={direction} onChange={event => updateDirection(event.target.value as Direction)}>
              <option value="BUY">BUY / Beli</option><option value="SELL">SELL / Jual</option>
            </select></label>
            <label>Harga entry<input inputMode="decimal" value={entry} onChange={event => updateEntry(event.target.value)}/></label>
            <label>Volume (lot)<input inputMode="decimal" value={volume} onChange={event => setVolume(event.target.value)}/></label>
            <label>Take profit {targetDistance !== null && <span className="sc-distance">{decimal(targetDistance)} pip dari entry</span>}
              <input aria-label="Take profit" inputMode="decimal" value={tp} onChange={event => setTp(event.target.value)}/>
            </label>
            <label>Stop loss {stopDistance !== null && <span className="sc-distance">{decimal(stopDistance)} pip dari entry</span>}
              <input aria-label="Stop loss" inputMode="decimal" value={sl} onChange={event => setSl(event.target.value)}/>
            </label>
          </> : <>
            <label>Saldo ({spec.currency})<input inputMode="decimal" value={balance} onChange={event => setBalance(event.target.value)}/></label>
            <label>Risiko (%)<input inputMode="decimal" value={percent} onChange={event => setPercent(event.target.value)}/></label>
            <label>Stop loss (pip)<input inputMode="decimal" value={riskStop} onChange={event => setRiskStop(event.target.value)}/></label>
            <label>Nilai pip per lot ({spec.currency})<input inputMode="decimal" value={pipOverride ?? String(spec.pip * spec.units)} onChange={event => setPipOverride(event.target.value)}/></label>
          </>}
        </div>
        {mode === "position" && <>
          {quote && <button type="button" className="sc-use-quote" onClick={() => updateEntry(String(Number(quote.price.toFixed(spec.decimals))))}>Pakai harga pasar sebagai entry</button>}
          <p className={wrongOrder ? "sc-error note" : "note"}>{wrongOrder
            ? (direction === "BUY" ? "Untuk BUY, SL harus di bawah entry dan TP di atas entry." : "Untuk SELL, TP harus di bawah entry dan SL di atas entry.")
            : "TP dan SL awal berjarak 100 dan 50 pip. Semua harga bisa diubah."}</p>
        </>}
      </div>
      <div className="sc-forex-result" aria-live="polite">
        <small>{mode === "position" ? "Estimasi jika target tercapai" : "Estimasi ukuran posisi"}</small>
        <strong>{mode === "position" ? estimate ? money(estimate.reward, spec.currency) : "—" : sizing ? decimal(sizing.lots, 2) + " lot" : "—"}</strong>
        {mode === "position" ? <dl className="sc-forex-metrics">
          <div><dt>Potensi risiko</dt><dd>{estimate ? money(estimate.risk, spec.currency) : "—"}</dd></div>
          <div><dt>Rasio reward : risk</dt><dd>{estimate ? "1 : " + decimal(estimate.ratio, 2) : "—"}</dd></div>
          <div><dt>Jarak target</dt><dd>{estimate ? decimal(estimate.targetPips) + " pip" : "—"}</dd></div>
          <div><dt>Jarak stop loss</dt><dd>{estimate ? decimal(estimate.stopPips) + " pip" : "—"}</dd></div>
        </dl> : <p>{sizing ? "Batas risiko " + money(sizing.risk, spec.currency) : "Isi saldo, risiko (maksimal 100%) dan stop loss."}</p>}
        <p>{symbol === "XAUUSD" ? "Emas memakai 100 troy oz per lot dan 0,10 per pip." : "Forex memakai 100.000 unit per lot."}
          {" "}Hasil dalam {spec.currency}, sebelum spread, komisi, dan swap.{mode === "lots" ? " Lot dibulatkan ke bawah ke 0,01." : ""}</p>
      </div>
    </div>
  </section>;
}
