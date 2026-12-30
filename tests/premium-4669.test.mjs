import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propose, advance } from '../server/premium.mjs';
import { filterDiagnostic } from '../server/market-board.mjs';
import { pip } from '../lib/market-policy.mjs';

const t0 = Date.parse('2026-12-23T06:00:00Z') / 1000; // 13:00 WIB (Wednesday)
function makeHours(id, count, step, base = 1.1) {
  const p = pip(id);
  return Array.from({ length: count }, (_, i) => {
    const time = t0 - (count - i) * 3600;
    const open = base + i * step * p;
    const close = open + step * p;
    return { time, end: time + 3600, open, high: Math.max(open, close) + 2 * p, low: Math.min(open, close) - 2 * p, close, closed: true };
  });
}

test('premium swing rejects overextended impulse and accepts healthy trend', () => {
  const hours = makeHours('EURUSD', 14, 3);
  const sig = propose('EURUSD', { '1h': hours, '4h': [] }, t0);
  assert.equal(sig?.version, '4.6.73');
  assert.equal(sig?.method, 'H1 swing');

  // Overextended last 3 hours (> 1.75 ATR)
  const extreme = makeHours('EURUSD', 14, 1);
  const p = pip('EURUSD');
  for (let i = 11; i < 14; i++) {
    extreme[i].open = extreme[i - 1].close;
    extreme[i].close = extreme[i].open + 12 * p;
    extreme[i].high = extreme[i].close + p;
    extreme[i].low = extreme[i].open - p;
  }
  assert.equal(propose('EURUSD', { '1h': extreme, '4h': [] }, t0), null);
});

test('AzusaPremium cuts active USD position and cancels pending at news blackout', () => {
  const win = { eventId: 'cpi', title: 'CPI', knownAt: t0 - 3600, from: t0 + 3600, until: t0 + 7200 };
  const bar = { time: t0 + 3600, end: t0 + 7200, open: 1.102, high: 1.103, low: 1.099, close: 1.101, closed: true };
  const active = {
    id: 'fx69-EURUSD', market: 'EURUSD', engine: 'Premium', mode: 'live', version: '4.6.69',
    orderType: 'stop', timeframe: '1h', side: 'buy', status: 'active',
    entry: 1.1, sl: 1.098, tp: 1.104, validFrom: t0, checked: t0 + 3600, expiresAt: t0 + 18000, filledAt: t0 + 3600,
  };
  const cut = advance(active, [bar], [win]);
  assert.equal(cut.status, 'cut');
  assert.equal(cut.resolvedAt, t0 + 3600);
  assert.equal(cut.exit, 1.102);

  // Non-USD pair is unaffected by USD news
  const jpy = { ...active, market: 'EURJPY', entry: 160, sl: 159.5, tp: 161 };
  const jpyBar = { ...bar, open: 160.2, high: 160.3, low: 160.1, close: 160.25 };
  assert.equal(advance(jpy, [jpyBar], [win]).status, 'active');
});

test('filterDiagnostic separates Premium (Forex) and Golden (Gold & BTC)', () => {
  const sample = {
    at: 1798083475,
    rows: [
      { id: '1', market: 'EURUSD', engine: 'Premium' },
      { id: '2', market: 'XAUUSD', engine: 'Golden' },
      { id: '3', market: 'BTCUSDT', engine: 'Golden' },
    ],
    gates: { EURUSD: { n: 1 }, XAUUSD: { n: 2 }, BTCUSDT: { n: 3 } },
    blocked: ['EURUSD', 'XAUUSD'],
    engines: { XAUUSD: '4.6.46', BTCUSDT: '4.6.57' },
    backfill: { done: true },
    diagnostics: { EURUSD: {} },
    inputs: { EURUSD: {} },
  };
  const prem = filterDiagnostic(sample, 'premium');
  assert.deepEqual(prem.rows.map(r => r.market), ['EURUSD']);
  assert.deepEqual(Object.keys(prem.gates), ['EURUSD']);
  assert.equal(prem.engines, undefined);

  const gold = filterDiagnostic(sample, 'golden');
  assert.deepEqual(gold.rows.map(r => r.market), ['XAUUSD', 'BTCUSDT']);
  assert.deepEqual(Object.keys(gold.gates), ['XAUUSD', 'BTCUSDT']);
  assert.equal(gold.backfill, undefined);
});
test('Swing uses H1 only and increases reward with closed higher timeframe confirmations',()=>{
 for(const id of ['EURUSD','USDJPY'])for(const step of [-3,3]){
  const hours=makeHours(id,14,step,id==='USDJPY'?150:1.1);
  assert.equal(propose(id,{'15m':hours},t0),null);
  const base=propose(id,{'1h':hours},t0);
  const s=propose(id,{'1h':hours,'4h':hours,'1d':hours,'1w':hours},t0);
  assert.equal(s.timeframe,'1h');
  assert.ok(Math.abs(s.entry-s.sl)/pip(id)>=19.99999);
  assert.ok(s.netRR>base.netRR&&base.netRR>=1.25);
  assert.ok((s.tp-s.entry)*step>0&&(s.sl-s.entry)*step<0);
 }
});
