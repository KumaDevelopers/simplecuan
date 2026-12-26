import {cryptoPips} from "./crypto-units.mjs";
// BTCUSDT and XAUUSD M5 only: profit protection parks the stop just above entry
// and never ratchets higher, so a running trade can still reach TP.
export const M5_BREAKEVEN_FROM = Date.parse('2026-12-25T12:00:00+07:00') / 1000;
export const M5_BREAKEVEN_ARM = 0.5;      // closed candle at 50% of the way to TP
export const M5_BREAKEVEN_NET_PIPS = 5;   // net result when the stop is hit (0-10)
const PIP = Object.freeze({ ...cryptoPips, XAUUSD: 0.1 });
const fee = (s, k) => Math.max(0, Number(s.costs?.[k]) || 0);

export const usesM5Breakeven = s => Boolean(PIP[s.market]) && s.timeframe === '5m' &&
  s.createdAt >= M5_BREAKEVEN_FROM &&
  (s.market === 'XAUUSD' ? s.profitProtection : s.nonGoldProtection) === true;

// Spread, commission and slippage are added so the booked result stays positive.
export function m5BreakevenPrice(s) {
  const d = s.side === 'buy' ? 1 : -1;
  const offset = fee(s, 'spread') + fee(s, 'commission') + fee(s, 'slippage') + M5_BREAKEVEN_NET_PIPS * PIP[s.market];
  return Number((d * Math.ceil((d * s.entry + offset) / s.tick - 1e-8) * s.tick).toFixed(8));
}

export function lockM5Breakeven(s, bar, openTime, end, currentStop, arm = M5_BREAKEVEN_ARM) {
  const d = s.side === 'buy' ? 1 : -1, target = d * (s.tp - s.entry);
  if (!(target > 0 && s.tick > 0 && bar.closed === true && [60, 300].includes(end - openTime) &&
      openTime >= (s.fillObservedAt ?? s.filledAt))) return s;
  if (d * (bar.close - s.entry) / target + 1e-9 < arm) return s;
  const price = m5BreakevenPrice(s);
  // Only tighten, stay behind the close and below TP. A wick never arms it.
  if (d * (price - currentStop) < s.tick / 2 || d * (bar.close - price) < s.tick / 2 ||
      d * (s.tp - price) < s.tick / 2) return s;
  return { ...s, trailingStop: { price, from: s.trailingStop?.from ?? end, updatedAt: end, step: arm, phase: 'm5-breakeven' } };
}
