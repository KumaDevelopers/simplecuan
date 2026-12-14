import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceGoldenSignal, evaluateGoldenSignals, GOLDEN_VERSION, summarizeGoldenSignals } from '../lib/golden-engine.mjs';
import { signalVisuals } from '../lib/golden-display.mjs';
import { goldenResultLabel } from '../lib/golden-result-label.mjs';

const start = 1_796_790_000;
const market = { id: 'XAUUSD', precision: 2 };
const bar = (index, open, high, low, close, interval = 300) => ({
  time: start + index * interval, end: start + (index + 1) * interval,
  open, high, low, close, closed: true,
});
const trade = (extra = {}) => ({
  id: 'buy-m15', setupKey: 'buy-m15', market: 'XAUUSD', version: GOLDEN_VERSION,
  mode: 'live', timeframe: '15m', executionTimeframe: '5m', side: 'buy', status: 'active',
  createdAt: start - 600, validFrom: start - 300, expiresAt: start + 900,
  entry: 3790, entryLow: 3789.9, entryHigh: 3790.1, sl: 3785, tp: 3800, tick: .01,
  filledAt: start - 300, fillObservedAt: start, lastEvaluatedAt: start,
  costs: { spread: .3, commission: .1, slippage: .1 }, riskWithCosts: 5.5,
  profitProtection: true, ...extra,
});

test('BUY tightens at each close, ignores intrabar progress, and never moves backward', () => {
  const first = bar(0, 3791, 3798, 3789, 3796);
  const still = advanceGoldenSignal(trade(), first);
  assert.equal(still.trailingStop, undefined);
  const next = bar(1, 3796, 3797.3, 3789, 3797);
  const armed = advanceGoldenSignal(still, next);
  assert.equal(armed.status, 'active');
  assert.deepEqual(armed.trailingStop, { price: 3790.51, from: next.end, updatedAt: next.end, step: .7 });
  const stages = [
    bar(2, 3797, 3798.1, 3794, 3798),
    bar(3, 3798, 3799.2, 3796, 3799),
    bar(4, 3799, 3799.7, 3797.5, 3799.5),
    bar(5, 3799.5, 3799.55, 3798.05, 3798.3),
  ];
  let current = armed;
  const expected = [3795, 3797, 3798, 3798];
  for (const [i, candle] of stages.entries()) {
    current = advanceGoldenSignal(current, candle);
    assert.equal(current.status, 'active');
    assert.equal(current.trailingStop.price, expected[i]);
    assert.equal(current.sl, 3785);
  }
  assert.equal(current.trailingStop.updatedAt, stages[2].end);
  const visuals = signalVisuals([current], { bars: [first, next, ...stages], period: 300, selectedId: current.id });
  assert.match(visuals.labels[0].text, /SL trail: 3798/);
  assert.equal(visuals.lines.find(line => line.id.endsWith(':trailing-stop')).y1, 3798);
  const result = advanceGoldenSignal(current, bar(6, 3798.2, 3798.4, 3797.6, 3797.8));
  assert.equal(result.status, 'cut');
  assert.ok(result.r > 0);
  assert.equal(result.exit, 3797.9);
  assert.equal(result.trailingExit, true);
  assert.match(goldenResultLabel(result, market), /Signal Buy CUT PROFIT[\s\S]+SL trail: 3798.00[\s\S]+Exit: 3797.90 \| Trailing SL/);
});

test('SELL mirrors BUY and gap through a protected stop can still be CUT LOSS', () => {
  const sell = trade({ side: 'sell', entry: 3790, sl: 3795, tp: 3780 });
  const armed = advanceGoldenSignal(sell, bar(0, 3789, 3791, 3782.8, 3783));
  assert.equal(armed.trailingStop.price, 3789.49);
  const moved = advanceGoldenSignal(armed, bar(1, 3783, 3786, 3781.9, 3782));
  assert.equal(moved.trailingStop.price, 3785);
  const gap = advanceGoldenSignal(moved, bar(2, 3791, 3792, 3790.9, 3791.5));
  assert.equal(gap.status, 'cut');
  assert.equal(gap.exit, 3791.1);
  assert.ok(gap.r < 0);
  assert.match(goldenResultLabel(gap, market), /CUT LOSS/);
  const stats = summarizeGoldenSignals([gap, { ...gap, id: 'paid', r: .3 }, { ...gap, id: 'flat', r: 0 }]);
  assert.equal(stats.cutLosses, 1);
  assert.equal(stats.cutProfits, 1);
  assert.equal(stats.breakEvenExits, 1);
  assert.equal(stats.wins, 1);
  assert.equal(stats.losses, 1);
  assert.equal(stats.takeProfits, 0);
  assert.equal(stats.stopLosses, 0);
});

test('initial SL and TP settle first, and an earlier trail applies on ambiguous next bars', () => {
  const third = bar(0, 3791, 3799, 3784, 3798);
  assert.equal(advanceGoldenSignal(trade(), third).status, 'sl');
  assert.equal(advanceGoldenSignal(trade(), bar(0, 3791, 3800.2, 3786, 3798)).status, 'tp');
  const armed = advanceGoldenSignal(trade(), bar(0, 3791, 3799, 3786, 3798));
  const both = advanceGoldenSignal(armed, bar(1, 3798, 3800.1, 3794, 3799));
  assert.equal(both.status, 'cut');
  assert.equal(both.ambiguous, true);
  assert.equal(advanceGoldenSignal(armed, bar(1, 3801, 3802, 3794, 3799)).status, 'tp');
});

test('no trailing on pending, unrelated markets, unclosed candles, or coarse LIVE observations', () => {
  const candle = bar(0, 3797, 3799.5, 3796, 3799);
  for (const overrides of [{ status: 'pending', filledAt: null }, { market: 'BTCUSDT' }, { profitProtection: false }]) {
    assert.equal(advanceGoldenSignal(trade(overrides), candle).trailingStop, undefined);
  }
  assert.equal(advanceGoldenSignal(trade(), { ...candle, closed: false }).trailingStop, undefined);
  assert.equal(advanceGoldenSignal(trade(), { ...candle, end: start + 900 }).trailingStop, undefined);
  assert.ok(advanceGoldenSignal(trade({ mode: 'technical-replay' }), { ...candle, end: start + 900 }).trailingStop);
  assert.equal(advanceGoldenSignal(trade(), bar(1, 3797, 3799.5, 3796, 3799)).status, 'unresolved');
});

test('live migration arms existing positions prospectively across refreshes', () => {
  const first = bar(0, 3797, 3799.5, 3786, 3799);
  const next = bar(1, 3799, 3799.8, 3798, 3799.5);
  const previous = trade({ version: '4.36.0', profitProtection: undefined });
  const firstScan = evaluateGoldenSignals({ market: 'XAUUSD', frames: { '5m': [first] },
    asOf: first.end, previousSignals: [previous] });
  const adopted = firstScan.signals[0];
  assert.equal(adopted.version, '4.36.0');
  assert.equal(adopted.profitProtectionFrom, first.end);
  assert.equal(adopted.trailingStop, undefined);
  const second = evaluateGoldenSignals({ market: 'XAUUSD', frames: { '5m': [first, next] },
    asOf: next.end, previousSignals: firstScan.signals });
  assert.equal(second.signals[0].trailingStop.price, 3798);
});

test('an early conflict exit in profit uses CUT PROFIT even without trailing', () => {
  const signal = trade({ status: 'cut', exit: 3794, r: .64, resolvedAt: start,
    conflictExit: { timeframe: '30m', side: 'sell' } });
  assert.match(goldenResultLabel(signal, market), /CUT PROFIT[\s\S]+Exit: 3794.00 \| Lawan M30 SELL/);
});

test('Gold trend trail uses confirmed high only from next bar, with modeled costs',()=>{
  let s=trade({goldTrendTrail:true});
  for(const b of [bar(0,3790,3793,3789,3792),bar(1,3792,3795,3791,3794),bar(2,3794,3798.3,3793,3797.5)]) s=advanceGoldenSignal(s,b);
  assert.equal(s.status,'active');
  assert.equal(s.trailingStop.reference,'high');
  assert.equal(s.trailingStop.price,3795.5);
  const result=advanceGoldenSignal(s,bar(3,3797.5,3798,3795,3796));
  assert.equal(result.exit,3795.4);
  assert.equal(result.status,'cut');
});

test('Gold ignores a pre-fill wick and conflicting M5 pressure',()=>{
  const p=trade({goldTrendTrail:true,status:'pending',filledAt:null,fillObservedAt:null});
  const s=advanceGoldenSignal(p,{...bar(0,3791,3799,3789,3792),goldDirectionPressure:1});
  assert.equal(s.status,'active');
  assert.equal(s.trailingStop,undefined);
  const a=advanceGoldenSignal(s,bar(1,3792,3794,3791,3793));
  const b=advanceGoldenSignal(a,bar(2,3793,3795,3792,3794));
  const c=advanceGoldenSignal(b,{...bar(3,3794,3799,3793,3796),goldDirectionPressure:-1});
  assert.equal(c.trailingStop,undefined);
  const d=advanceGoldenSignal(b,bar(3,3794,3799,3793,3796));
  assert.equal(d.trailingStop,undefined,'impossible lock beyond the close must not execute');
});

test('Gold SELL on 14 Dec M1: two lower closes and low confirm 80%, then exit at next retracement',()=>{
  let s=trade({side:'sell',timeframe:'5m',executionTimeframe:'1m',entry:3677.1,sl:3686.15,tp:3662.37,goldTrendTrail:true});
  const candles=[
    [3670.634,3671.119,3668.138,3669.081],
    [3669.081,3669.941,3668.288,3668.503],
    [3668.503,3669.646,3664.983,3665.518],
    [3665.518,3666.995,3665.279,3666.763],
    [3666.763,3668.685,3666.179,3668.412],
    [3668.412,3668.784,3667.187,3668.086],
    [3668.086,3668.858,3666.536,3667.93],
    [3667.93,3671.155,3667.824,3668.905]];
  for(const [i,row] of candles.entries()){
    assert.equal(s.status,'active');
    s=advanceGoldenSignal(s,bar(i,...row,60));
    if(i===2)assert.equal(s.trailingStop.price,3669.23);
  }
  assert.equal(s.trailingStop.reference,'low');
  assert.equal(s.status,'cut');
  assert.equal(s.exit,3669.33);
});

for(const side of ['buy','sell']) test('Gold '+side+' allows one pullback, tightens after two and never loosens',()=>{
  const d=side==='buy'?1:-1;
  const price=x=>3790+d*x;
  const candle=(i,low,high,close)=>{
    const a=price(low),b=price(high);
    return bar(i,price(close),Math.max(a,b),Math.min(a,b),price(close));
  };
  let s=trade({side,sl:price(-5),tp:price(10),goldTrendTrail:true,goldTrendRoom:true});
  for(const b of [candle(0,0,3,2),candle(1,2,6,5),candle(2,4,8.5,8)])
    s=advanceGoldenSignal(s,b);
  assert.equal(s.trailingStop.price,price(3));
  const first=advanceGoldenSignal(s,candle(3,4,8,7));
  assert.equal(first.status,'active');
  assert.equal(first.trailingStop.price,price(3));
  const resume=advanceGoldenSignal(first,candle(4,4,10.1,9.9));
  assert.equal(resume.status,'tp');
  const fresh=advanceGoldenSignal(first,candle(4,4,8.8,6.5));
  assert.equal(fresh.goldTrailTrend.adverse,0);
  assert.equal(fresh.trailingStop.price,price(3));
  const second=advanceGoldenSignal(first,candle(4,4,7,6.5));
  assert.equal(second.status,'active');
  assert.equal(second.trailingStop.price,price(5.5));
  assert.equal(second.trailingStop.phase,'pullback');
  const rebound=advanceGoldenSignal(second,candle(5,6,8.6,8));
  assert.equal(rebound.trailingStop.price,price(5.5));
  assert.equal(advanceGoldenSignal(rebound,candle(6,4,8,5)).status,'cut');
});
