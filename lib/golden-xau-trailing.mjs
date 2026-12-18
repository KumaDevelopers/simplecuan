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

// Gold near-target protection for newly issued signals. Only a closed,
// fully post-fill M1/M5 interval can establish the favorable extreme.
// An already-hit SL/TP must have been resolved before calling this function.
export const GOLD_NEAR_TP_STEPS=Object.freeze([
  {progress:.75,lock:.25},{progress:.80,lock:.40},
  {progress:.90,lock:.60},{progress:.95,lock:.75},
]);
export function protectGoldNearTarget(signal,bar,openTime,end){
  if(signal.market!=='XAUUSD'||!signal.profitProtection||!signal.goldNearTargetGuard||
     signal.status!=='active'||bar.closed!==true||![60,300].includes(end-openTime)||
     !Number.isFinite(signal.fillObservedAt)||openTime<signal.fillObservedAt||
     (Number.isFinite(signal.goldNearTargetFrom)&&openTime<signal.goldNearTargetFrom))return signal;
  const d=signal.side==='buy'?1:-1, distance=d*(signal.tp-signal.entry),tick=signal.tick;
  if(!(distance>0&&tick>0))return signal;
  const peak=d===1?bar.high:bar.low;
  const progress=d*(peak-signal.entry)/distance;
  const step=GOLD_NEAR_TP_STEPS.findLast(s=>progress+1e-9>=s.progress);
  if(!step)return signal;
  const cost=Math.max(0,Number(signal.costs?.spread)||0)+Math.max(0,Number(signal.costs?.commission)||0);
  const slip=Math.max(0,Number(signal.costs?.slippage)||0);
  const clean=n=>Number(n.toFixed(8));
  // Desired net lock, capped below TP. Do not fabricate a fill at the
  // proposed stop if the wick already reversed before we observed it.
  const lock=Math.min(distance-2*tick,Math.max(cost+slip+tick,step.lock*distance+cost+slip));
  if(!(lock>0&&lock>cost+slip))return signal;
  const stop=clean(d*Math.ceil((d*signal.entry+lock)/tick-1e-8)*tick);
  if(d*(signal.tp-stop)<tick||d*(stop-effectiveGoldenStop(signal))<tick/2)return signal;
  const evidence={progress:clean(progress),peak,observedAt:end,close:bar.close,proposedStop:stop,step:step.progress};
  if(d*(bar.close-stop)<tick/2){
    const exit=clean(bar.close-d*slip);
    const risk=signal.riskWithCosts||Math.abs(signal.entry-signal.sl)+cost+slip;
    if(!(exit>0&&risk>0))return signal;
    return {...signal,status:'cut',resolvedAt:end,exit,r:clean((d*(exit-signal.entry)-cost)/risk),
      nearTargetExit:evidence,outcomeTimeframe:end-openTime===60?'1m':'5m',
      resolution:'Gold: harga mendekati TP lalu menutup melewati batas proteksi; exit pada close teramati setelah slippage.'};
  }
  return {...signal,trailingStop:{price:stop,from:signal.trailingStop?.from??end,updatedAt:end,step:step.progress,phase:'near-target',lockFraction:step.lock,referencePrice:peak},
    nearTargetProtection:evidence};
}
