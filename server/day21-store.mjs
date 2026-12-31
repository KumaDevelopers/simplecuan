import {randomUUID} from 'node:crypto';
import {replay21} from './replay-21.mjs';
import {version21,symbols21,end21,eligible21} from '../lib/day21.mjs';
const memo=new Map(), cooldown=new Map();
let table;
const key=id=>id==='BTCUSDT'?'2026-12-21-wib-sim-4657-btc':'2026-12-21-wib-sim-4664-auto2-'+id;
const legacy='2026-12-21-wib-sim-4664-auto1';
const valid=(rows,id)=>Array.isArray(rows)&&rows.every(s=>eligible21(s)&&s.market===id&&s.version===version21(id));
function safeError(e){
 const m=String(e?.message??'');
 return /^(Warmup|Gap|Feed|Invalid feed|Version|Exit|Pair|Data)[\w :.-]{0,150}$/.test(m)?m:'Calculation or storage failed';
}
async function ensure(sql){
 table??=sql`CREATE TABLE IF NOT EXISTS sc_day_recalculation (
   code text PRIMARY KEY, payload jsonb, owner text, retry_at timestamptz, saved_at timestamptz)`.then(()=>true).catch(e=>{table=null;throw e});
 await table;
}
export async function calculatePair21(id,run=replay21){
 const r=await run(id);
 if(r.symbol!==id||!valid(r.rows,id))throw Error('Invalid calculation');
 return JSON.parse(JSON.stringify(r.rows));
}
export async function calculate21(run=replay21){
 return Object.fromEntries(await Promise.all(symbols21.map(async id=>[id,await calculatePair21(id,run)])));
}
async function lookup(sql,id){
 if(memo.has(id))return {rows:memo.get(id),state:'ready'};
 await ensure(sql);
 const [row]=await sql`SELECT payload,retry_at>now() AS busy,owner FROM sc_day_recalculation WHERE code=${key(id)}`;
 if(valid(row?.payload,id)){memo.set(id,row.payload);return {rows:row.payload,state:'ready'}}
 const [old]=id==='XAUUSD'?await sql`SELECT payload->'XAUUSD' AS rows FROM sc_day_recalculation WHERE code=${legacy}`:[];
 if(id==='XAUUSD'&&valid(old?.rows,id)){memo.set(id,old.rows);return {rows:old.rows,state:'ready'}}
 return {state:row?.owner&&row.busy?'running':row?.payload?.error?'retry':'pending',error:row?.payload?.error};
}
// Runs on a dedicated scheduled request, with a database lease for each independent pair.
export async function runDayPair(sql,id,run=replay21){
 if(!symbols21.includes(id)||Date.now()<end21*1000)return {state:'pending'};
 let token;
 try{
  const state=await lookup(sql,id);
  if(state.state==='ready'||state.state==='running')return state;
  token=randomUUID();
  const [claim]=await sql`INSERT INTO sc_day_recalculation(code,owner,retry_at)
   VALUES(${key(id)},${token},now()+interval '90 seconds')
   ON CONFLICT(code) DO UPDATE SET owner=excluded.owner,retry_at=excluded.retry_at
   WHERE (sc_day_recalculation.payload IS NULL OR jsonb_typeof(sc_day_recalculation.payload)='object')
     AND sc_day_recalculation.retry_at<=now() RETURNING code`;
  if(!claim)return state;
  try{
   const rows=await calculatePair21(id,run);
   const [saved]=await sql`UPDATE sc_day_recalculation SET payload=${JSON.stringify(rows)}::jsonb,
      saved_at=now(),owner=NULL WHERE code=${key(id)} AND owner=${token} RETURNING code`;
   if(saved){memo.set(id,rows);return {state:'ready',rows}}
   return {state:'pending'};
  }catch(e){
   const error=safeError(e);
   console.error('SIM 21 Dec',id,error);
   await sql`UPDATE sc_day_recalculation SET payload=${JSON.stringify({error})}::jsonb,
      owner=NULL,retry_at=now()+interval '60 seconds' WHERE code=${key(id)} AND owner=${token}`;
   return {state:'retry',error};
  }
 }catch(e){console.error('SIM 21 Dec storage',id,e?.code);return {state:'retry',error:'Database unavailable'}}
}
export async function dayStatus(sql,id){
 try{return await lookup(sql,id)}catch{return {state:'retry',error:'Database unavailable'}}
}
// Gold's rollback starts on Dec 22. Dec 21 is read-only for XAU.
export async function scheduled21(sql,id,scheduled){
 if(id==='XAUUSD'){
  const state=await dayStatus(sql,id);
  if(state.state==='ready'||state.error==='Database unavailable')return state;
  return {state:'skipped'};
 }
 return scheduled?runDayPair(sql,id):dayStatus(sql,id);
}
export async function dayBook(sql,schedule){
 const entries=await Promise.all(symbols21.map(async id=>{
  const status=await dayStatus(sql,id);
  if(status.state==='ready')return [id,status.rows];
  if(id==='BTCUSDT'&&schedule&&status.state!=='running'&&Date.now()>=(cooldown.get(id)??0)){
   cooldown.set(id,Date.now()+90000);
   schedule(()=>runDayPair(sql,id));
  }
  return null;
 }));
 const book=Object.fromEntries(entries.filter(Boolean));
 return Object.keys(book).length?book:null;
}
