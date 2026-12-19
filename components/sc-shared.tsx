"use client";
import { useSiteTheme } from "./use-site-theme";
import { Moon, Sun } from "lucide-react";

export type User = { username: string; role: "admin" | "member" };
export const formatDate = (value: string | number) => new Date(value).toLocaleString("id-ID", {
  timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export async function siteRequest<T>(url: string, body?: object, method = body ? "POST" : "GET", timeout = 17000): Promise<T> {
  const response = await fetch(url, {
    method, body: body ? JSON.stringify(body) : undefined, cache: "no-store",
    headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(timeout),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || "Layanan belum tersedia.");
  return data;
}

export function Brand({ href = "/", indonesia = false }: { href?: string; indonesia?: boolean }) {
  return <a href={href} className="sc-logo"><img src="/simplecuan.svg" width="25" alt=""/>{indonesia ? <span style={{display:"grid",lineHeight:1.05}}>SimpleCuan{" "}<span style={{fontSize:"0.47em",letterSpacing:"0.22em",textTransform:"uppercase",marginTop:3}}>Indonesia</span></span> : "SimpleCuan"}</a>;
}

export function ThemeToggle() {
  const [theme, setTheme] = useSiteTheme();
  const dark = theme === "dark";
  function toggle() { setTheme(dark ? "light" : "dark"); }
  return <button className="sc-theme" type="button" aria-label={dark ? "Tema terang" : "Tema gelap"} aria-pressed={dark} onClick={toggle}>
    {dark ? <Sun size={19}/> : <Moon size={19}/>}
  </button>;
}

export type Signal = {
  id: string; symbol: string; direction: "BUY" | "SELL"; timeframe: string;
  entry: string; tp: string; sl: string; note: string; created_at: string; result_pips?: string | number | null;
};
export const biasLabels = {
  usd_up: "Good for USD / Bad for Gold",
  usd_down: "Bad for USD / Good for Gold",
  mixed: "Mix Data",
};
// Retain the existing database enum for historical predictions.
export function predictionLabels(currency='USD'){
 return currency==='USD'?biasLabels:{usd_up:'Good for '+currency,usd_down:'Bad for '+currency,mixed:'Mix Data'};
}
export type Prediction = {
  id: string; title: string; analysis: string | null; release_at: string;
  audience: "public" | "member"; reveal_at: string | null; waiting: boolean;
  bias: keyof typeof biasLabels | null; verdict: "valid" | "failed" | null;
};
export type PredictionFeed = {
  items: Prediction[]; valid: number; failed: number; serverTime: string;
};

export function SignalResult({ value, unit = "pips" }: { value: number; unit?: string }) {
  if (!Number.isFinite(value)) return null;
  const outcome = value > 0 ? "profit" : value < 0 ? "loss" : "even";
  return <b className="signal-result" data-outcome={outcome}>
    {value > 0 ? "+" : ""}{value.toLocaleString("id-ID", { maximumFractionDigits: 8, useGrouping: false })} {unit}
  </b>;
}

export function SignalContent({ signal }: { signal: Signal }) {
  return <>
    <div className="row"><h3>{signal.symbol}</h3><b className={signal.direction === "BUY" ? "plus" : "minus"}>{signal.direction}</b>
      {signal.result_pips != null && <SignalResult value={Number(signal.result_pips)}/>}
    </div>
    <small>{signal.timeframe} · Admin · {formatDate(signal.created_at)} WIB</small>
    <dl className="sc-levels">{([["Entry",signal.entry],["TP",signal.tp],["SL",signal.sl]]).map(([label,value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
    )}</dl>
    {signal.note && <p className="sc-editorial-text">{signal.note}</p>}
  </>;
}

export function PredictionContent({ prediction, admin = false }: { prediction: Prediction; admin?: boolean }) {
  const status = prediction.waiting ? "Waiting" : prediction.verdict === "valid" ? "Valid" :
    prediction.verdict === "failed" ? "Gagal" : "Tayang";
  return <>
    <div className="row sc-prediction-top"><h3>{prediction.title}</h3>
      <b className="sc-prediction-status" data-status={status}>{status}</b></div>
    <small>{prediction.audience === "member" ? "Khusus member" : "Publik"} · Rilis {formatDate(prediction.release_at)} WIB</small>
    {prediction.reveal_at && (prediction.waiting || admin) && <p className="sc-prediction-time">
      Tayang {formatDate(prediction.reveal_at)} WIB
    </p>}
    {(!prediction.waiting || admin) && <>
      {prediction.bias && <p className="sc-prediction-bias">{predictionLabels(prediction.title.match(/^\[([A-Z]{3})\]/)?.[1])[prediction.bias]}</p>}
      {prediction.analysis && <p className="sc-editorial-text">{prediction.analysis}</p>}
    </>}
  </>;
}
export function PredictionCounts({ feed }: { feed: Pick<PredictionFeed, "valid" | "failed"> }) {
  return <div className="row sc-prediction-counts" aria-label="Hasil prediksi">
    <span>Valid <strong>{feed.valid}</strong></span><span>Gagal <strong>{feed.failed}</strong></span>
  </div>;
}
