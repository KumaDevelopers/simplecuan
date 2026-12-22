import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {eligible21,board21,start21,end21,chartTotals,replace21,symbols21} from '../lib/day21.mjs';
import {byId} from '../lib/instruments.mjs';
import {combinedRows} from '../lib/golden-combined.mjs';
import {totals} from '../lib/market-policy.mjs';
import {calculate21} from '../server/day21-store.mjs';
import {replayDay} from '../server/replay-21.mjs';
const sample={market:'BTCUSDT',version:'4.6.64',createdAt:start21,mode:'technical-replay',status:'sl',id:'old',resolvedAt:end21-1,r:-1,pips:-10,entry:1000,exit:1100,side:'sell'};
test('only within-day SIM outcomes change, including exactly 00:00 WIB',()=>{
 const keep=[{mode:'live'},{market:'GBPUSD'},{createdAt:start21-1},{resolvedAt:end21},{status:'active'},{createdAt:end21,resolvedAt:end21+1}].map((patch,i)=>({...sample,...patch,id:'keep'+i}));
 assert.ok(eligible21(sample));
 assert.ok(keep.every(s=>!eligible21(s)));
 const newer={...sample,version:'4.6.57',pips:10,exit:900,r:1,status:'cut'};
 const rows=[...keep,sample];
 const result=replace21(rows,[newer,newer],'BTCUSDT');
 assert.deepEqual(result,[...keep,newer]);
 assert.deepEqual(replace21(result,[newer],'BTCUSDT'),result);
 assert.equal(rows.at(-1).version,'4.6.64');
});
test('does not publish a partial day on data failure',async()=>{
 await assert.rejects(calculate21(async id=>{if(id==='XAUUSD')throw Error('Gap');return {symbol:id,rows:[]}}),/Gap/);
 await assert.rejects(calculate21(async symbol=>({symbol,rows:[{...sample,version:'4.6.64'}]})),/Invalid/);
});
test('identical chart and board values, including XAU archived old outcomes',async()=>{
 const book=await calculate21(async symbol=>{
  const {frames,asOf}=JSON.parse(fs.readFileSync('tests/fixtures/check464/'+symbol+'.json'));
  const delta=Math.floor((end21-asOf)/300)*300;
  for(const bars of Object.values(frames))for(const b of bars){b.time+=delta;b.end+=delta}
  if(symbol==='XAUUSD')frames['1m']=[];
  return replayDay(symbol,frames);
 });
 const old=symbols21.map(market=>({...sample,id:'old'+market,market,tp:900,sl:1100,filledAt:start21+300}));
 const feed=board21({rows:old,at:end21+1},JSON.parse(JSON.stringify(book)));
 for(const symbol of symbols21){
  const market=byId[symbol],prior=old.filter(s=>s.market===symbol);
  const state={market,signals:[],replayReport:{version:symbol==='BTCUSDT'?'4.6.57':'4.6.46',signals:prior,adjusted21:book[symbol]},goldSimArchives:[{version:'4.6.46',signals:prior}]};
  const chart=combinedRows(state),board=feed.rows.filter(s=>s.market===symbol);
  assert.deepEqual(chart,board);
  assert.ok(chart.every(s=>s.version===(symbol==='BTCUSDT'?'4.6.57':'4.6.64')));
  const a=chartTotals(chart,market),b=totals(board);
  assert.ok(a.n>0);
  for(const key of ['wr','profit','loss','net','n'])assert.equal(a[key],b[key]);
  assert.equal(feed.gates[symbol].n,b.n);
 }
});
test('no manual control and no retransmission to Telegram',()=>{
 const page=fs.readFileSync('components/sc-golden-page.tsx','utf8');
 assert.doesNotMatch(page,/Replay21|Jalankan replay|api\/replay-21/);
 assert.doesNotMatch(fs.readFileSync('server/day21-store.mjs','utf8'),/telegram|sendMessage|distribute\(/);
});
import {runDayPair,dayStatus,dayBook} from '../server/day21-store.mjs';
test('BTC publishes independently when XAU has missing candles; retry is persisted',async()=>{
 const db=new Map();
 let now=Date.now();
 const sql=async(parts,...args)=>{
  const q=parts.join('?').replace(/\s+/g,' ').trim();
  if(q.startsWith('CREATE TABLE'))return [];
  if(q.startsWith('SELECT')){const r=db.get(args[0]);return r?[{...r,busy:r.retry>now}]:[]}
  if(q.startsWith('INSERT')){
   const [k,owner]=args,r=db.get(k);
   if(r&&(Array.isArray(r.payload)||r.retry>now))return [];
   db.set(k,{payload:r?.payload??null,owner,retry:now+90000});return [{code:k}]
  }
  if(q.startsWith('UPDATE')){
   const [payload,k,owner]=args,r=db.get(k);
   if(r?.owner!==owner)return [];
   db.set(k,{payload:JSON.parse(payload),owner:null,retry:now+60000});return [{code:k}]
  }
  throw Error('Unexpected query');
 };
 const bitcoin={...sample,id:'new',version:'4.6.57',adjusted21:true};
 const btc=await runDayPair(sql,'BTCUSDT',async symbol=>({symbol,rows:[bitcoin]}));
 assert.equal(btc.state,'ready');
 const fail=await runDayPair(sql,'XAUUSD',async()=>{throw Error('Gap 1m 2026-12-21 12:01')});
 assert.equal(fail.state,'retry');
 assert.match((await dayStatus(sql,'XAUUSD')).error,/Gap 1m/);
 assert.deepEqual(await dayBook(sql,null),{BTCUSDT:[bitcoin]});
 const gold={...bitcoin,market:'XAUUSD',version:'4.6.64',id:'gold'};
 now+=61000;
 assert.equal((await runDayPair(sql,'XAUUSD',async symbol=>({symbol,rows:[gold]}))).state,'ready');
 const ready=await dayBook(sql,null);
 assert.deepEqual(ready,{BTCUSDT:[bitcoin],XAUUSD:[gold]});
 // A ready record is immutable when the scheduled job runs again.
 assert.equal((await runDayPair(sql,'BTCUSDT',async()=>{throw Error('Must not run')})).state,'ready');
});
