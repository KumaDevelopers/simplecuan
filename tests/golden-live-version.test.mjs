import test from 'node:test';
import assert from 'node:assert/strict';
import { goldenLiveVersion } from '../lib/golden-live-version.mjs';
import { goldenStrategyVersion } from '../lib/golden-engine.mjs';
import { btcVersion } from '../server/btc-h1-trail.mjs';

test('chart matches live engine per symbol without changing BTC replay', () => {
  assert.equal(goldenLiveVersion('BTCUSDT'), btcVersion);
  assert.equal(btcVersion, '4.6.74');
  assert.equal(goldenStrategyVersion('BTCUSDT'), '4.6.72');
  for (const symbol of ['ETHUSDT','ADAUSDT','SOLUSDT','XRPUSDT'])
    assert.equal(goldenLiveVersion(symbol), '4.6.72');
  assert.equal(goldenLiveVersion('XAUUSD'), '4.6.75');
});
