import test from 'node:test';
import assert from 'node:assert/strict';
import {cryptoIssue71,protect71} from '../lib/crypto71.mjs';
import {goldenStrategyVersion,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
const base={timeframe:'15m',side:'buy',createdAt:101,sourceClosedAt:100,htf:[{closedAt:99,trend:1}]};
const issue=(market,efficiency,volRatio=1.5)=>cryptoIssue71({...base,market,cryptoRegime:{efficiency,volRatio,volScale:1,state:'trend'}},[]);
test('pair-specific volume and efficiency filters',()=>{
 for(const [id,ok,bad] of [['BTCUSDT',.3,.6],['ETHUSDT',.45,.3],['SOLUSDT',.45,.65],['XRPUSDT',.2,.4]]){
 assert.equal(issue(id,ok),undefined);assert.ok(issue(id,bad));
 }
 assert.ok(issue('ADAUSDT',.4,1));assert.equal(issue('ADAUSDT',.4,1.6),undefined);
});
test('BTC stale decision and future trend observations',()=>{
 const btc={...base,market:'BTCUSDT',cryptoRegime:{efficiency:.3,volRatio:2},htf:[{closedAt:105,trend:-1}]};
 assert.equal(cryptoIssue71(btc,[]),undefined);
 assert.ok(cryptoIssue71({...btc,createdAt:400},[]));
});
test('lock requires post-fill M5 close, covers fees, never widens',()=>{
 for(const d of [-1,1]){
 const s={r7:true,market:'BTCUSDT',timeframe:'15m',entry:100,side:d>0?'buy':'sell',tp:100+d*10,riskWithCosts:5,tick:.01,fillObservedAt:300,costs:{spread:.1,commission:.2,slippage:.1}};
 const b={time:300,end:600,closed:true,close:100+d*5},stop=100-d*4;
 const lock=protect71(s,b,stop).trailingStop;
 assert.ok(d*(lock.price-100)>.4);
 assert.equal(protect71(s,b,lock.price),undefined);
 assert.equal(protect71(s,{...b,time:0,end:300},stop),undefined);
 assert.equal(protect71({...s,r7:false},b,stop),undefined);
 assert.equal(protect71({...s,timeframe:'4h'},b,stop),undefined);
 }
});
test('legacy records remain valid',()=>{
 assert.equal(goldenStrategyVersion('BTCUSDT'),'4.6.72');
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.46');
 for(const v of ['4.6.57','4.6.70','4.6.71'])assert.ok(supportsGoldenSignalVersion(v));
});
