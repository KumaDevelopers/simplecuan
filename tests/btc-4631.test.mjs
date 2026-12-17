import test from 'node:test';
import assert from 'node:assert/strict';
import {btcHistoryLoader} from '../server/btc-history.mjs';
import {btcValue} from '../lib/golden-btc-flex.mjs';
import {supportsGoldenSignalVersion,goldenStrategyVersion} from '../lib/golden-engine.mjs';
test('BTC restore pages closed history only, with warm reuse and no manufactured gap fills',async()=>{
 const rows=Array.from({length:2200},(_,i)=>({time:(i+1)*300,end:(i+2)*300,closed:true}));
 const load=btcHistoryLoader();
 let calls=0;
 const beforePage=async (symbol,tf,n,before)=>{
  calls++;
  assert.equal(symbol,'BTCUSDT');
  assert.ok(n<=1000);
  return rows.filter(x=>x.end<=before).slice(-n);
 };
 const latest=rows.slice(-400);
 assert.deepEqual(await load('5m',latest,beforePage),rows);
 assert.deepEqual(await load('5m',latest,beforePage),rows);
 assert.equal(calls,2);
 assert.deepEqual(await btcHistoryLoader()('5m',latest,async()=>{throw Error('missing')}),latest);
 assert.equal(latest.length,400);
});
test('BTC value route ignores future candles, rejects shocks and preserves previous versions',()=>{
 const bars=Array.from({length:70},(_,i)=>({time:i*300,close:40000+i,high:40010+i,low:39990+i}));
 const values=bars.map(b=>({fast:b.close-2,slow:b.close-4}));
 const r={atr:20,volRatio:1,shock:false};
 const setups=btcValue(bars,values,55,r);
 assert.ok(setups.length);
 assert.deepEqual(setups,btcValue(bars.slice(0,56),values.slice(0,56),55,r));
 assert.deepEqual([],btcValue(bars,values,55,{...r,shock:true}));
 assert.ok(supportsGoldenSignalVersion('4.6.30'));
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.41');
});
