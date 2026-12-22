import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {eligible21,board21,start21,end21,chartTotals,replace21,symbols21} from '../lib/day21.mjs';
import {byId} from '../lib/instruments.mjs';
import {combinedRows} from '../lib/golden-combined.mjs';
import {totals} from '../lib/market-policy.mjs';
import {calculate21} from '../server/day21-store.mjs';
import {replayDay} from '../server/replay-21.mjs';
const sample={market:'BTCUSDT',version:'4.6.57',createdAt:start21,mode:'technical-replay',status:'sl',id:'old',resolvedAt:end21-1,r:-1,pips:-10,entry:1000,exit:1100,side:'sell'};
test('only within-day SIM outcomes change, including exactly 00:00 WIB',()=>{
 const keep=[{mode:'live'},{market:'GBPUSD'},{createdAt:start21-1},{resolvedAt:end21},{status:'active'},{createdAt:end21,resolvedAt:end21+1}].map((patch,i)=>({...sample,...patch,id:'keep'+i}));
 assert.ok(eligible21(sample));
 assert.ok(keep.every(s=>!eligible21(s)));
 const newer={...sample,version:'4.6.64',pips:10,exit:900,r:1,status:'cut'};
 const rows=[...keep,sample];
 const result=replace21(rows,[newer,newer],'BTCUSDT');
 assert.deepEqual(result,[...keep,newer]);
 assert.deepEqual(replace21(result,[newer],'BTCUSDT'),result);
 assert.equal(rows.at(-1).version,'4.6.57');
});
test('does not publish a partial day on data failure',async()=>{
 await assert.rejects(calculate21(async id=>{if(id==='XAUUSD')throw Error('Gap');return {symbol:id,rows:[]}}),/Gap/);
 await assert.rejects(calculate21(async symbol=>({symbol,rows:[sample]})),/Invalid/);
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
  const state={market,signals:[],replayReport:{version:'4.6.64',signals:prior,adjusted21:book[symbol]},goldSimArchives:[{version:'4.6.46',signals:prior}]};
  const chart=combinedRows(state),board=feed.rows.filter(s=>s.market===symbol);
  assert.deepEqual(chart,board);
  assert.ok(chart.every(s=>s.version==='4.6.64'));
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
