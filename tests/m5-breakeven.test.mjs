import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceSignal } from '../lib/golden-signal-execution.mjs';
import { cutGoldM5OnDominance } from '../lib/golden-m5-dominance-exit.mjs';
import { validBar } from '../lib/instruments.mjs';
import { M5_BREAKEVEN_FROM as FROM } from '../lib/m5-breakeven.mjs';

const make = (market, extra = {}) => {
  const gold = market === 'XAUUSD', entry = gold ? 3600 : 49000, unit = gold ? 1 : 100;
  return { market, timeframe: '5m', side: 'buy', status: 'active', mode: 'technical-replay', version: '4.6.57',
    createdAt: FROM, filledAt: FROM, fillObservedAt: FROM, lastEvaluatedAt: FROM, tick: .01,
    entry, sl: entry - 5 * unit, tp: entry + 10 * unit, riskWithCosts: 6 * unit,
    costs: gold ? { spread: .3, commission: .1, slippage: .1 } : { spread: 7, commission: 98, slippage: 10 },
    ...(gold ? { profitProtection: true, goldTrendTrail: true, goldNearTargetGuard: true } : { nonGoldProtection: true }), ...extra };
};
const bar = (i, open, high, low, close) => ({ time: FROM + i * 300, end: FROM + (i + 1) * 300, open, high, low, close, closed: true });
const run = (s, b) => advanceSignal(s, b, { frameSeconds: { '5m': 300 }, validBar, ledgerVersions: new Set() });

for (const [market, unit, lock] of [['XAUUSD', 1, 3601], ['BTCUSDT', 100, 49165]]) {
  const s = make(market), p = x => s.entry + x * unit;
  test(`${market} M5: stop parks near entry and does not ratchet; TP reachable`, () => {
    const a = run(s, bar(0, p(0), p(9), p(0), p(8)));
    assert.equal(a.status, 'active');
    assert.equal(a.trailingStop.price, lock);
    const b = run(a, bar(1, p(8), p(9.8), p(7), p(9.6)));
    assert.equal(b.trailingStop.price, lock);
    assert.equal(run(b, bar(2, p(9.6), p(10.5), p(3), p(10))).status, 'tp');
  });
  test(`${market} M5: pullback exits with small positive result`, () => {
    const a = run(s, bar(0, p(0), p(7), p(0), p(6)));
    const b = run(a, bar(1, p(6), p(6), p(0), p(1)));
    assert.equal(b.status, 'cut');
    assert.ok(b.r > 0);
  });
}
test('M15 and older M5 positions keep the previous rules', () => {
  for (const extra of [{ timeframe: '15m' }, { createdAt: FROM - 1 }]) {
    const a = run(make('XAUUSD', extra), bar(0, 3600, 3609, 3600, 3608));
    assert.notEqual(a.trailingStop?.phase, 'm5-breakeven');
  }
});
test('Gold M5 dominance: profit moves the stop instead of closing, loss still cuts', () => {
  const s = make('XAUUSD', { goldAdaptiveDirection: true });
  const go = close => {
    const b = { ...bar(0, 3600, Math.max(close, 3600) + 1, Math.min(close, 3600) - 1, close), goldM5Dominance: { side: 'sell', at: FROM + 300, timeframe: '5m' } };
    return cutGoldM5OnDominance(s, { ...s, lastEvaluatedAt: b.end }, b);
  };
  assert.equal(go(3603).status, 'active');
  assert.equal(go(3603).trailingStop.price, 3601);
  assert.equal(go(3598).status, 'cut');
});
