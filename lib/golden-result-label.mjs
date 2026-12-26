import {cryptoPair,cryptoPips} from "./crypto-units.mjs";
import { GOLDEN_LABELS, goldenCutLabel, isGoldenOutcome } from "./golden-display.mjs";

/** Realized price move; TP, SL and CUT are net of recorded spread/commission, exit already includes modeled slippage. */
export function goldenRealizedAmount(signal, market) {
  if (!Number.isFinite(signal.exit) || !Number.isFinite(signal.entry)) return null;
  const cost=["tp","sl","cut"].includes(signal.status) ? Math.max(0,Number(signal.costs?.spread)||0)+Math.max(0,Number(signal.costs?.commission)||0) : 0;
  const delta=(signal.side === "buy" ? 1 : -1)*(signal.exit-signal.entry)-cost;
  const precision=Number.isInteger(market.precision)?Math.max(0,Math.min(8,market.precision)):2;
  const pip=cryptoPair(market.id) ? cryptoPips[market.id] : market.id === "XAUUSD" ? .1 : market.category === "Forex" ? (market.quote === "JPY" ? .01 : .0001) : null;
  const amount=pip ? Math.round(delta/pip*10)/10 : Number(delta.toFixed(precision));
  return { value: amount === 0 ? 0 : amount, unit: pip ? "pips" : market.quote || "price units" };
}

export function goldenRealizedMove(signal, market) {
  const amount = goldenRealizedAmount(signal, market);
  return amount ? `${amount.value > 0 ? "+" : ""}${amount.value} ${amount.unit}` : null;
}

/** Model price move after recorded fees, not account P/L. */
export function goldenResultLabel(signal, market, timezone = "Asia/Jakarta") {
  const side = signal.side === "buy" ? "Buy" : "Sell";
  const tf = GOLDEN_LABELS[signal.timeframe] || signal.timeframe;
  const status = signal.status === "cut" ? goldenCutLabel(signal) : ({tp:"TP",sl:"SL",pending:"PENDING",active:"ACTIVE",expired:"EXP",cancelled:"CANCEL",unresolved:"?"})[signal.status] || signal.status;
  const precision = Number.isInteger(market.precision) ? Math.max(0,Math.min(8,market.precision)) : 2;
  const format = n => Number.isFinite(n) ? n.toFixed(precision) : "-";
  const amount = isGoldenOutcome(signal) ? goldenRealizedMove(signal, market) : null;
  const result = amount === null ? "" : `${amount} - `;
  let date = "";
  const btcFinished = cryptoPair(market.id) && isGoldenOutcome(signal) && Number.isFinite(signal.resolvedAt) && (!Number.isFinite(signal.createdAt) || signal.resolvedAt >= signal.createdAt);
  const finished = ((market.id === "XAUUSD" || market.category === "Forex") && isGoldenOutcome(signal) && Number.isFinite(signal.resolvedAt)) || btcFinished;
  const labelAt = finished || signal.status === "cut" ? signal.resolvedAt ?? signal.createdAt : signal.createdAt;
  if (Number.isFinite(labelAt)) {
    const stamp = new Date(labelAt * 1000);
    if (Number.isFinite(stamp.getTime())) {
      try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("id-ID", {timeZone: timezone, day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).formatToParts(stamp).map(p => [p.type, p.value]));
        date = `\n${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}${timezone === "Asia/Jakarta" ? " WIB" : ""}`;
      } catch { date = `\n${stamp.toISOString().slice(0,16).replace("T"," ")} UTC`; }
    }
  }
  // Gold ACTIVE must show when the price crossing was observed, not imply
  // that the limit filled at its publication time or the source candle open.
  let observed = "";
  if (market.id === "XAUUSD" && signal.status === "active") {
    if (Number.isFinite(signal.fillObservedAt)) {
      const evidence=signal.fillEvidence;
      const period=evidence?.periodSeconds;
      const tfLabel=period===60?"M1":period===300?"M5":period?`${period/60}m`:(signal.executionTimeframe||"OHLC").toUpperCase();
      try {
        const t=new Intl.DateTimeFormat("id-ID",{timeZone:timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(signal.fillObservedAt*1000));
        observed=`\n${signal.activationSource ? "Market virtual" : "Fill teramati"} ${t.replace(".",":")} (${tfLabel})`;
      } catch { observed="\nFill teramati (OHLC)"; }
    } else observed="\nFill lama: bukti waktu tidak lengkap";
  }
  if (signal.status === "cut") {
    const conflict = signal.conflictExit;
    const reason = conflict ? `Lawan ${GOLDEN_LABELS[conflict.timeframe] || conflict.timeframe} ${conflict.side.toUpperCase()}`
      : signal.nearTargetExit ? "Proteksi dekat TP" : signal.structureExit ? "Break struktur" : signal.trailingExit ? "Trailing SL" : signal.sessionExit ? "Jeda WIB" : "";
    observed = `\nExit: ${format(signal.exit)}${reason ? " | " + reason : ""}`;
  }
  const provenance = market.id === "XAUUSD" && signal.status === "active" ? (signal.mode === "technical-replay" ? "SIM · " : "LIVE · ") : "";
  const source = signal.liveReview ? " | LIVE dihitung ulang" : signal.mode === "technical-replay" ? " | SIM" : finished && signal.mode === "live" ? " | LIVE" : "";
  if (finished && date) date = "\nSelesai " + date.slice(1);
  if (btcFinished && Number.isFinite(signal.filledAt) && signal.filledAt <= signal.resolvedAt) {
    const fill = new Date(signal.filledAt*1000);
    try {
      const stamp = new Intl.DateTimeFormat("en-GB",{timeZone:timezone,day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(fill);
      date += "\nAktif " + stamp.replace(",","") + (timezone==="Asia/Jakarta" ? " WIB" : "");
    } catch { if(Number.isFinite(fill.getTime())) date += "\nAktif "+fill.toISOString().slice(0,16).replace("T"," ")+" UTC"; }
  }
  return `${result}${provenance}Signal ${side}${signal.activationSource ? " MARKET" : ""} ${status}\nE: ${format(signal.entry)} | TP: ${format(signal.tp)}\n${signal.trailingStop ? "SL trail: " + format(signal.trailingStop.price) : "SL: " + format(signal.sl)} | ${tf}${source}${signal.version ? " · v"+signal.version : ""}${date}${observed}`;
}

// Supplemental statistic. Keep the signed realized P/L and source ledger intact.
export function goldOnePipStats(rows){
  const closed=rows.filter(s=>!s.reverseAtActivation&&isGoldenOutcome(s)&&Number.isFinite(s.r));
  const amounts=closed.map(s=>goldenRealizedAmount(s,{id:'XAUUSD',precision:2})?.value);
  if(!closed.length||amounts.some(n=>!Number.isFinite(n)))return null;
  const wins=amounts.filter((n,i)=>n>=1&&closed[i].r>0).length;
  return {wins,closed:closed.length,nearFlat:amounts.filter(n=>Math.abs(n)<1).length,rate:100*wins/closed.length};
}
