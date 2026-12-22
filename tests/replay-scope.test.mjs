import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dayBook,scheduled21} from '../server/day21-store.mjs';
import {loadDay,end} from '../server/replay-21.mjs';
import {frames} from '../lib/instruments.mjs';
test('Gold retry is read only and cannot enqueue a second job',async()=>{
 const sql=async(parts,...args)=>{
  const q=parts.join('?');
  if(q.includes('CREATE TABLE'))return [];
  assert.ok(q.includes('SELECT'));
  return args[0].endsWith('XAUUSD')?[{payload:{error:'Feed XAUUSD 5m page 2'}}]:[];
 };
 for(const scheduled of [true,false])assert.deepEqual(await scheduled21(sql,'XAUUSD',scheduled),{state:'skipped'});
 const tasks=[];
 await dayBook(sql,f=>tasks.push(f));
 assert.equal(tasks.length,1);
 assert.deepEqual(await dayBook(async()=>[{payload:[]}],()=>assert.fail()),{BTCUSDT:[],XAUUSD:[]});
 assert.equal((await scheduled21(sql,'XAUUSD',true)).state,'ready');
});
test('Gold stops at sufficient W1/M30 history and still rejects missing M5',async()=>{
 const load=async(id,tf,n,before)=>{
  if(tf==='1m')throw Error('M1 unavailable');
  assert.equal(before,end);
  const step=frames[tf];
  return Array.from({length:55+Math.ceil(86400/step)},(_,i)=>({time:end-step*(i+1),end:end-step*i,closed:true,open:10,high:11,low:9,close:10}));
 };
 const f=await loadDay('XAUUSD',load);
 assert.equal(f['1w'].length,56);
 assert.equal(f['30m'].length,103);
 await assert.rejects(loadDay('XAUUSD',async(...a)=>(await load(...a)).filter(b=>a[1]!=='5m'||b.end!==end)),/Gap 5m/);
});
test('workflow checks only BTC and still fails on a failed BTC replay',()=>{
 const file=fs.readFileSync('.github/workflows/simplecuan-day21.yml','utf8');
 assert.match(file,/symbol=BTCUSDT/);assert.doesNotMatch(file,/XAUUSD/);assert.match(file,/exit 1/);
});
