// BTC live uses H1 Trail. Historical replay keeps the generic crypto version.
import { goldenStrategyVersion } from './golden-engine.mjs';
export const btcVersion = '4.6.74';
export const goldenLiveVersion = market =>
  market === 'BTCUSDT' ? btcVersion : goldenStrategyVersion(market);
