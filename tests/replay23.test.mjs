import test from 'node:test';
import assert from 'node:assert/strict';
import {automatic23,start23,end23,windows23,revision23} from '../lib/replay23.mjs';
import {marketRows} from '../lib/fx-market.mjs';
import {step23,member23} from '../server/replay23.mjs';
import {frames,byId} from '../lib/instruments.mjs';
import {evaluateGoldenSignals,GOLDEN_FRAMES,goldenStrategyVersion} from '../lib/golden-engine.mjs';
import {symbols} from '../server/premium.mjs';

const stamp=start23+15*3600;
const item={id:'a',mode:'live',engine:'Premium',market:'EURUSD',createdAt:stamp,filledAt:stamp+60,resolvedAt:stamp+600,status:'sl',pips:-20};
test('23 WIB: replace only finished market groups, preserve LIVE, active and adjacent days',()=>{
 const live=Object.freeze(item),active={...item,status:'active',id:'b',resolvedAt:null};
 const old={...item,mode:'technical-replay'},next={...item,id:'next',createdAt:end23,resolvedAt:end23+90};
 const btc={...item,engine:'Golden',market:'BTCUSDT',id:'btc'};
 const sim={...old,market:'EURJPY',pips:13,status:'tp'};
 const rows=[live,active,old,next,btc],saved=structuredClone(rows);
 const book={revision:revision23,forex:{ready:true,rows:[sim]}};
 assert.deepEqual(marketRows(rows,null,'live','resolvedAt',book),[live,active,next,btc]);
 assert.deepEqual(marketRows(rows,null,'','resolvedAt',book).map(x=>x.id),['b','next','btc','sim23-EURJPY-a']);
 for(const basis of ['createdAt','filledAt','resolvedAt'])
   assert.deepEqual(marketRows(rows,null,'technical-replay',basis,book).map(x=>x.pips),[13]);
 assert.deepEqual(marketRows(rows,null,'','resolvedAt',{...book,revision:'old'}),saved);
 assert.deepEqual(rows,saved);
});
function feed(id,tf,n,before){
 const size=frames[tf],end=Math.floor(before/size)*size;
 return Array.from({length:n},(_,i)=>{
  const time=end-size*(n-i),v=id==='BTCUSDT'?50000:id==='XAUUSD'?2500:1.12;
  return {time,end:time+size,closed:true,open:v,high:v+.001,low:v-.001,close:v,volume:100};
 });
}
test('M5 history paged independently from recent checkpoints, FX staged, no republish',async()=>{
 let state=null;
 for(let i=0;i<2+Math.ceil(symbols.length/3);i++){
   state=await step23(state,end23+60*i,Date.now()+40000,feed);
   assert.equal(member23(state).forex.pairs,undefined);
 }
 assert.equal(state.BTCUSDT.ready,true);
 assert.equal(state.XAUUSD.ready,true);
 assert.equal(state.XAUUSD.bars5m,2196);
 assert.equal(state.forex.checked,symbols.length);
 assert.equal(state.forex.ready,true);
 assert.deepEqual(await step23(state,end23+3600,Date.now()+40000,()=>assert.fail()),state);
});
test('feed outage keeps old results visible, schedules retry',async()=>{
 const state=await step23(null,end23,Date.now()+40000,async()=>[]);
 assert.equal(state.BTCUSDT.ready,false);
 assert.ok(state.BTCUSDT.retryAt>end23);
});
test('BTC active BUY cut at 20 WIB uses candle open, never original SL or later close',()=>{
 const from=windows23[0].from,market=byId.BTCUSDT;
 const bars=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,feed(market.id,tf,100,from+300)]));
 const signal={id:'news-test',market:market.id,mode:'technical-replay',version:goldenStrategyVersion(market.id),
  timeframe:'5m',executionTimeframe:'5m',status:'active',entry:49993.2,sl:49893.2,tp:50200,createdAt:stamp,side:'buy',
  filledAt:stamp+300,fillObservedAt:stamp+300,lastEvaluatedAt:from,expiresAt:end23};
 const report=evaluateGoldenSignals({market,frames:bars,mode:'technical-replay',asOf:from+300,
  previousSignals:[signal],options:{btcHistory:true,replay23:true,replayFrom:from}});
 const result=report.signals.find(s=>s.id===signal.id);
 assert.equal(result?.status,'cut');
 assert.equal(result.resolvedAt,from);
 assert.ok(Math.abs(result.r-.068)<1e-9);
 assert.equal(signal.status,'active');
});
test('Gold uses complete M5 when minute candles are unavailable, rejects holes in M5',async()=>{
 const state={revision:revision23,BTCUSDT:{ready:true,rows:[]}};
 const noMinutes=(id,tf,n,before)=>tf==='1m'?[]:feed(id,tf,n,before);
 const ok=await step23(state,end23,Date.now()+40000,noMinutes);
 assert.equal(ok.XAUUSD.execution,'M5');
 assert.equal(ok.XAUUSD.ready,true);
 const gap=await step23(state,end23,Date.now()+40000,(id,tf,n,before)=>
   noMinutes(id,tf,n,before).filter(b=>tf!=='5m'||b.time!==stamp));
 assert.equal(gap.XAUUSD.ready,false);
});
test('SIM and Gabungan show a recomputed BTC result once, LIVE loss stays intact',()=>{
 const btc={...item,market:'BTCUSDT',engine:'Golden',pips:-43};
 const sim={...btc,mode:'technical-replay'};
 const update={...sim,status:'cut',resolvedAt:windows23[0].from,r:.068,pips:1};
 const book={revision:revision23,BTCUSDT:{ready:true,rows:[update]}};
 for(const source of ['','technical-replay','live']){
   const rows=marketRows([btc,sim],null,source,'resolvedAt',book);
   assert.equal(rows.length,1);
   assert.equal(rows[0].pips,source==='live'?-43:1);
 }
});

test('member API defaults to recomputed results, preserves original LIVE and never duplicates rows',()=>{
 const live={...item,market:'BTCUSDT',engine:'Golden',pips:-43};
 const old={...live,mode:'technical-replay'};
 const sim={...old,status:'cut',pips:1};
 const feed={rows:[live,old,item],replay23:{revision:revision23,BTCUSDT:{ready:true,rows:[sim]}}};
 const saved=structuredClone(feed);
 const board=automatic23(feed);
 assert.deepEqual(board.rows.map(s=>s.pips),[-20,1]);
 assert.deepEqual(marketRows(board.rows,null,'technical-replay').map(s=>s.pips),[1]);
 assert.deepEqual(marketRows([...board.rows,...board.live23],null,'live'),[item,live]);
 assert.deepEqual(feed,saved);
 assert.equal(automatic23(board),board);
});
