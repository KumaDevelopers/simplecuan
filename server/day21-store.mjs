import {randomUUID} from 'node:crypto';
import {replay21} from './replay-21.mjs';
import {symbols21,end21,eligible21} from '../lib/day21.mjs';
let memo,table,retry=0;
const key='2026-12-21-wib-sim-4664-auto1';
function valid(book){
 return symbols21.every(id=>Array.isArray(book?.[id])&&book[id].every(s=>eligible21(s)&&s.market===id&&s.version==='4.6.64'));
}
export async function calculate21(run=replay21){
 const pairs=await Promise.all(symbols21.map(async id=>{
  const result=await run(id);
  if(result.symbol!==id)throw Error('Market mismatch');
  return [id,result.rows];
 }));
 const book=JSON.parse(JSON.stringify(Object.fromEntries(pairs)));
 if(!valid(book))throw Error('Invalid 21 Dec calculation');
 return book;
}
export async function dayBook(sql,schedule){
 if(memo)return memo;
 if(Date.now()<retry||Date.now()<end21*1000)return null;
 try{
  table??=sql`CREATE TABLE IF NOT EXISTS sc_day_recalculation (
   code text PRIMARY KEY, payload jsonb, owner text, retry_at timestamptz, saved_at timestamptz)`.then(()=>true);
  await table;
  const [row]=await sql`SELECT payload, retry_at>now() AS busy FROM sc_day_recalculation WHERE code=${key}`;
  if(valid(row?.payload))return memo=row.payload;
  if(row?.busy||!schedule){retry=Date.now()+10000;return null}
  const token=randomUUID();
  const [claim]=await sql`INSERT INTO sc_day_recalculation(code,owner,retry_at)
   VALUES(${key},${token},now()+interval '90 seconds')
   ON CONFLICT(code) DO UPDATE SET owner=excluded.owner,retry_at=excluded.retry_at
   WHERE sc_day_recalculation.payload IS NULL AND sc_day_recalculation.retry_at<=now() RETURNING code`;
  if(claim)schedule(async()=>{
   try{
    const book=await calculate21();
    const [saved]=await sql`UPDATE sc_day_recalculation SET payload=${JSON.stringify(book)}::jsonb,
      saved_at=now(),owner=NULL WHERE code=${key} AND owner=${token} RETURNING code`;
    if(saved)memo=book;
   }catch(e){console.error('SIM 21 Dec pending',e?.message)}
  });
  retry=Date.now()+10000;
 }catch(e){table=null;retry=Date.now()+60000;console.error('SIM 21 Dec storage',e?.code)}
 return null;
}
