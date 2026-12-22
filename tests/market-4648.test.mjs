import test from 'node:test';
import assert from 'node:assert/strict';
import {distribute,totals,performance,day} from '../lib/market-policy.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {byId,frames,bucketTime} from '../lib/instruments.mjs';
import {scanPremium,advance,periods,symbols} from '../server/premium.mjs';
import {board} from '../server/market-board.mjs';
const now=Date.parse('2026-12-18T07:00:00Z')/1000;
const signal=(id,engine,score)=>({id,engine,market:engine==='Premium'?'EURUSD':'BTCUSDT',score,createdAt:now,filledAt:now,mode:'live',status:'active',expiresAt:now+900});
const a=signal('a','Golden',90),b=signal('b','Premium',90),c=signal('c','Premium',96);
const end=(s,pips,status)=>({...s,pips,status,r:Math.sign(pips),resolvedAt:now});
test('BTC, EURUSD, USDJPY distances and direction',()=>{
 for(const [market,entry,exit,value] of [['BTCUSDT',44500,44100,40],['EURUSD',1.068,1.067,10],['USDJPY',160,159.9,10]]){
  assert.deepEqual(goldenRealizedAmount({side:'sell',entry,exit,status:'tp'},byId[market]),{value,unit:'pips'});
 }
});
test('Public feed selects one active LIVE or SIM, best score, Golden wins ties',()=>{
 assert.equal(distribute([],[b,a],now).rows[0].id,'a');
 assert.equal(distribute([],[a,c],now).rows[0].id,'c');
 assert.equal(distribute([],[a,c],now,['EURUSD']).rows[0].id,'a');
 assert.equal(distribute([],[{...a,mode:'technical-replay'},{...b,createdAt:now-200,filledAt:now-200}],now).rows[0].id,'a');
 assert.equal(distribute([a],[a,c],now).rows.length,1);
});
test('36 - 40 needs 54, no more releases at net 50, WIB roll',()=>{
 const first=distribute([{...a,sharedAt:now}],[end(a,36,'cut'),b],now);
 assert.equal(first.remaining,14);
 const second=distribute(first.rows,[end(b,-40,'sl'),c],now);
 assert.equal(second.net,-4);assert.equal(second.remaining,54);
 const last=distribute(second.rows,[end(c,54,'tp'),signal('d','Golden',100)],now);
 assert.equal(last.net,50);assert.equal(last.rows.length,3);
 assert.equal(distribute(last.rows,[],now+86400).net,0);
 assert.notEqual(day(now+36000),day(now));
});
test('Daily and recent performance are descriptive only',()=>{
 const rows=Array.from({length:20},(_,i)=>({...end(a,i<14?1:-1,i<14?'tp':'sl'),resolvedAt:now-(i>=17||i===0?86400:0)}));
 const g=performance(rows,now);assert.equal(g.wr,70);assert.equal(g.days[1].wr,25);assert.equal('hold' in g,false);
 assert.equal(performance([1,1,1,-1,-1].map(x=>end(a,x,'cut')),now).wr,60);
 assert.equal(totals([end(a,30,'tp'),end(b,-20,'sl'),end(c,-8,'cut'),end(a,16,'cut')]).net,18);
});
function feed(id,tf,n){
 const t=bucketTime(now,tf),p=id.endsWith('JPY')?.01:.0001;
 return Array.from({length:n},(_,i)=>{
  const time=t-(n-i)*frames[tf],x=(id.endsWith('JPY')?150:1)+(tf==="15m"?Math.abs(i-(n-16)):i)*p;
  return {time,end:time+frames[tf],closed:true,open:x-p,close:x,low:x-p*1.1,high:x+p*.1};
 });
}
test('9 FX markets, six frames, cached slot, max three, H1 stop target, no M5',async()=>{
 let calls=0;
 const fx=await scanPremium(null,now,(...args)=>{calls++;return feed(...args)});
 assert.equal(symbols.length,9);assert.equal(fx.rows.length,3);
 assert.deepEqual(Object.keys(fx.diagnostics.EURUSD.inputs),periods);
 assert.equal(periods.includes('5m'),false);
 for(const s of fx.rows)assert.ok(s.orderType==='stop'&&s.tp>s.entry&&s.version==="4.6.66"&&s.netRR>=.35&&s.netRR<.44);
 const cached=await scanPremium(fx,now+60,()=>{throw Error()});
 assert.equal(cached,fx);assert.equal(calls,27);
});
test('Cut profit starts at 15 pips, adaptive loss and stop first on ambiguous candle',()=>{
 const s={market:'EURUSD',side:'buy',entry:1.068,sl:1.066,tp:1.071,status:'active',validFrom:now};
 const bar={time:now,end:now+900,open:1.070,high:1.0701,low:1.068,close:1.0694,closed:true};
 assert.equal(advance(s,[bar]).status,'active');
 assert.equal(advance(s,[{...bar,close:1.0695}]).pips,15);
 assert.equal(advance(s,[{...bar,low:1.0664,close:1.0665}]).pips,-15);
 assert.equal(advance(s,[{...bar,low:1.065,high:1.072}]).status,'sl');
});
test('Public read returns only selected feed when another scanner owns the lease',async()=>{
 const sql=async ([q])=>{
  if(q.startsWith('UPDATE'))return [];
  assert.match(q,/SELECT public_feed FROM/);return [{public_feed:{rows:[a]},members:{rows:[a,b,c]}}];
 };
 assert.deepEqual(await board(sql,'public_feed'),{rows:[a]});
});
test('Late FX feed retries at bounded intervals, no repeated scan per reader',async()=>{
 let calls=0;
 const old=await scanPremium(null,now,()=>{calls++;throw Error()});
 const second=await scanPremium(old,now+180,()=>{calls++;throw Error()});
 const third=await scanPremium(second,now+240,()=>{calls++;throw Error()});
 assert.equal(calls,18);assert.equal(third,second);
});
test('Premium sell, no profit credited on ambiguous first touch',()=>{
 const pending={market:'GBPJPY',side:'sell',entry:161.1,tp:160.8,sl:161.3,status:'pending',validFrom:now,expiresAt:now+3600};
 const bar={time:now,end:now+900,open:161,high:161.15,low:160.7,close:160.9,closed:true};
 const active=advance(pending,[bar]);
 assert.equal(active.status,'active');
 const tp=advance(active,[{...bar,time:bar.end,end:bar.end+900}]);
 assert.equal(tp.status,'tp');assert.equal(tp.pips,30);
});

import {btcSetupIssue} from '../lib/btc-setup-quality.mjs';
import {propose} from '../server/premium.mjs';
import {refresh} from '../server/market-board.mjs';
test('4.6.49 zero wins does not block a valid Premium setup, which remains private while pending',async()=>{
 const past=symbols.map(market=>({...end(b,-40,'sl'),id:'loss-'+market,market,createdAt:now-86400,resolvedAt:now-18000}));
 const fx=await scanPremium({rows:past},now,feed);
 const released=fx.rows.filter(s=>s.status==='pending');
 assert.equal(released.length,3);
 for(const row of released)assert.equal(fx.diagnostics[row.market].gate.wr,0);
 assert.equal(distribute([],fx.rows,now).rows.length,0);
});
test('4.6.49 old WR hold flags in a persisted checkpoint cannot block public distribution',async()=>{
 const at=Math.floor(Date.now()/1000);
 const golden={BTCUSDT:{revision:12,at,gate:{wr:25,hold:true},rows:[{...a,createdAt:at,filledAt:at,expiresAt:at+900}]}};
 const fx={slot:bucketTime(at,'15m'),diagnostics:{},rows:[],backfill:{done:true}};
 const sql=async()=>[{revision:12,payload:null,failed:false}];
 const result=await refresh(sql,{golden,fx},true);
 assert.equal(result.public_feed.rows[0].id,a.id);
});
test('4.6.49 BTC selection uses only information known at the signal close',()=>{
 for(const d of [1,-1]){
  const row={market:'BTCUSDT',timeframe:'15m',side:d===1?'buy':'sell',entry:44000,sl:44000-d*200,atr:100,sourceClosedAt:now,
   htf:[{trend:d,closedAt:now},{trend:-d,closedAt:now}],cryptoRegime:{efficiency:.5,volRatio:1,slope:d*.4}};
  assert.equal(btcSetupIssue({...row,wr:0,status:'sl',r:-1}),null);
  assert.match(btcSetupIssue({...row,cryptoRegime:{...row.cryptoRegime,volRatio:.7}}),/volume/);
  assert.match(btcSetupIssue({...row,cryptoRegime:{efficiency:.95,volRatio:3,slope:d*1.5}}),/impuls/);
  const wide={...row,sl:44000-d*300,htf:[{trend:d,closedAt:now},{trend:d,closedAt:now+1}]};
  assert.match(btcSetupIssue(wide),/ATR/);
  assert.equal(btcSetupIssue({...wide,sourceClosedAt:now+1}),null);
 }
});
test('Forex rejects excessive range on H1 despite momentum',()=>{
 const f=Object.fromEntries(periods.map(tf=>[tf,feed('EURUSD',tf,20)]));
 assert.ok(propose('EURUSD',f,now));
 f['1h'].at(-1).high+=.001;
 assert.equal(propose('EURUSD',f,now),null);
});
