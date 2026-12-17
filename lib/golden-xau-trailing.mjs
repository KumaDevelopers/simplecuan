import { nonGoldProtectedMarket } from "./golden-nongold-protection.mjs";
export const GOLD_TRAILING_STEPS = Object.freeze([
  { progress: .70, lock: 0 },
  { progress: .80, lock: .50 },
  { progress: .90, lock: .70 },
  { progress: .95, lock: .80 },
]);

export function effectiveGoldenStop(signal) {
  const trail = signal.trailingStop?.price;
  const side = signal.side === "buy" ? 1 : -1;
  return ((signal.profitProtection === true && signal.market === "XAUUSD") ||
    (signal.nonGoldProtection === true && nonGoldProtectedMarket(signal.market))) &&
    Number.isFinite(trail) && side * (trail - signal.entry) > 0 &&
    side * (signal.tp - trail) > 0 ? trail : signal.sl;
}

export function updateGoldTrailingStop(signal, bar, openTime, end) {
  // Coarse LIVE bars can resolve existing stops, but tightening requires
  // a closed M1/M5 observation. SIM uses the configured OHLC execution path.
  if (!signal.profitProtection || signal.market !== "XAUUSD" || signal.status !== "active" ||
      (Number.isFinite(signal.profitProtectionFrom) && end <= signal.profitProtectionFrom) ||
      (signal.mode === "live" && ![60, 300].includes(end - openTime))) return signal;
  const direction = signal.side === "buy" ? 1 : -1;
  const targetDistance = direction * (signal.tp - signal.entry);
  const tick = signal.tick;
  if (!(targetDistance > 0 && tick > 0)) return signal;
  if (signal.timeframe === "5m" && signal.version === "4.6.38") {
    // XAUUSD pip = 0.10. Never infer a post-fill wick from a fill candle.
    if (signal.trailingStop || !bar.closed || ![60,300].includes(end-openTime)) return signal;
    const reference = (signal.fillObservedAt ?? signal.filledAt) <= openTime
      ? (direction === 1 ? bar.high : bar.low) : bar.close;
    if (direction*(signal.tp-reference) > 2 + 1e-8) return signal;
    const fees = signal.costs ?? {};
    const lock = 1 + [fees.spread,fees.commission,fees.slippage].reduce((v,n)=>v+Math.max(0,Number(n)||0),0);
    const price = direction*Math.ceil((direction*signal.entry+lock)/tick-1e-8)*tick;
    if (direction*(bar.close-price)<tick/2 || direction*(signal.tp-price)<tick/2) return signal;
    signal.trailingStop = {price:Number(price.toFixed(8)),from:end,updatedAt:end,
      step:Math.max(0,1-2/targetDistance),lockPips:10};
    return signal;
  }
  let confirmed = false;
  let follow = false, reversal = false;
  const extreme = direction === 1 ? bar.high : bar.low;
  if (signal.goldTrendTrail && bar.closed && [60,300].includes(end-openTime) &&
      openTime >= signal.fillObservedAt) {
    // Do not use a fill candle's wick: it may predate the fill.
    const previous = signal.goldTrailTrend;
    const contiguous = previous?.end === openTime && previous.interval === end-openTime;
    const moving = contiguous && direction*(bar.close-previous.close)>0;
    const pressure = direction*(bar.goldDirectionPressure ?? 0);
    confirmed = moving && pressure >= 0 && (previous.moving || pressure > 0);
    signal.goldTrailTrend = {end, interval:end-openTime, close:bar.close, moving};
    if (signal.goldTrendRoom) {
      // Track a confirmed impulse until a pullback persists. A fresh
      // favorable extreme interrupts the reversal sequence.
      const prior = contiguous ? previous.peak : undefined;
      const fresh = !Number.isFinite(prior) || direction*(extreme-prior)>0;
      const adverse = !fresh && direction*(bar.close-previous.close)<0;
      const count = adverse ? (previous.adverse??0)+1 : 0;
      if (confirmed || Number.isFinite(prior)) {
        const peak = fresh ? extreme : prior;
        Object.assign(signal.goldTrailTrend,{peak,adverse:count});
        reversal = count>=2 || (pressure<0 && adverse);
        follow = !reversal;
      }
    }
  }
  const reference = reversal ? signal.goldTrailTrend.peak : confirmed ? extreme : bar.close;
  const progress = direction * (reference - signal.entry) / targetDistance;
  const step = GOLD_TRAILING_STEPS.findLast(row => progress + 1e-9 >= row.progress);
  if (!step) return signal;
  const { spread = 0, commission = 0, slippage = 0 } = signal.costs ?? {};
  const floor = spread + commission + slippage + tick;
  const fraction = follow ? (step.progress>=.95 ? .70 : step.progress>=.90 ? .50 : .25) : step.lock || .25;
  const locked = confirmed || follow || reversal
    ? Math.max(floor, fraction*targetDistance + spread + commission + slippage)
    : Math.max(floor, step.lock * targetDistance);
  const stop = direction * Math.ceil((direction * signal.entry + locked) / tick - 1e-8) * tick;
  // Every replacement is tighter, safely on the other side of the current
  // close, and becomes effective only on the following execution interval.
  if (direction * (stop - effectiveGoldenStop(signal)) < tick / 2 ||
      direction * (bar.close - stop) < tick / 2 || direction * (signal.tp - stop) < tick / 2) {
    // A wick may reverse past the proposed stop before this bar closes.
    // Fall back to the feasible close policy, never backfill an exit.
    if (confirmed && !follow) {
      const fallback = {...signal, goldTrendTrail:false};
      updateGoldTrailingStop(fallback,bar,openTime,end);
      if (fallback.trailingStop) signal.trailingStop = fallback.trailingStop;
    }
    return signal;
  }
  signal.trailingStop = {
    price: Number(stop.toFixed(8)),
    from: signal.trailingStop?.from ?? end,
    updatedAt: end,
    step: step.progress,
    ...(follow||reversal ? {phase:follow?'trend':'pullback',lockFraction:fraction,referencePrice:reference} : {}),
    ...(confirmed ? {reference:direction===1?'high':'low',extreme,confirmedClose:bar.close,
      confirmation:signal.goldTrailTrend.moving && bar.goldDirectionPressure===direction?'M5+close':'two-close-moves'} : {}),
  };
  return signal;
}
