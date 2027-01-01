import {outlookBook} from './outlook-book.mjs';
import {cachedSnapshot,rememberSnapshot,encodeSnapshot} from './snapshot-cache.mjs';
import {measureDollarTrend} from '../lib/dollar-context.mjs';
import {forecast} from '../lib/market-outlook.mjs';
import {firstDay,inSeason,seasonRows,listed} from '../lib/market-december.mjs';
import {verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {dayBook} from './day21-store.mjs';
import {board21} from '../lib/day21.mjs';
import {detailStart,midnight,keepDetail,archiveBatch} from '../lib/market-history.mjs';
import {randomUUID} from 'node:crypto';
import {sharedScan,readGolden} from './golden-store.mjs';
import {member23,step23} from './replay23.mjs';
import {history,scanMarket} from './golden-shared.mjs';
import {resumePremiumHistory,historyProgress} from './premium-history.mjs';
import {scanPremium} from './premium.mjs';
import {combinedRows,statusGroups} from '../lib/golden-combined.mjs';
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
import {activeFeed,publicResult,activationTime,day,distribute,performance} from '../lib/market-policy.mjs';
import {getFundamentalSnapshot} from './fundamentals.mjs';
import {buildMacroContext} from '../lib/fundamentals.mjs';
import {goldNewsWindows} from '../lib/golden-news-protection.mjs';
import {byId} from '../lib/instruments.mjs';

import {afterExit4664} from '../lib/risk-4664.mjs';
export function compact(data,previous=[]){
 const prior=new Map(previous.filter(s=>typeof s.afterTP==='boolean').map(s=>[s.id,s]));
 const bars=new Map((data.frames?.['5m']?.bars??[]).map(b=>[b.time,b]));
 const state={...data,signals:data.report.signals};
 const all=seasonRows(combinedRows(state));
 const groups=statusGroups(state,all);
 groups.incomplete=all.filter(s=>s.status==='unresolved');
 const rows=Object.values(groups).flat().map(s=>{
  const {id,market,timeframe,side,orderType,status,entry,tp,sl,score,createdAt,filledAt,fillObservedAt,directionHeld,resolvedAt,cancelledAt,exit,r,mode,expiresAt,validFrom,trailingStop,version}=s;
  return {id,market,timeframe,side,orderType,status,entry,tp,sl,score,createdAt,filledAt,fillObservedAt,directionHeld,resolvedAt,cancelledAt,exit,r,mode,expiresAt,validFrom,trailingStop,version,
    engine:'Golden',afterTP:prior.get(id)?.resolvedAt===resolvedAt&&prior.get(id)?.tp===tp?prior.get(id)?.afterTP:afterExit4664(s,bars,data.updatedAt),pips:goldenRealizedAmount(s,data.market)?.value??null};
 });
 const daily=data.frames?.['1d']?.bars?.slice(-21)??[],weekly=data.frames?.['1w']?.bars?.slice(-60)??[];
 const quote=data.frames?.['5m']?.bars?.at(-1)?.close;
 return {daily,weekly,quote,rows,liveReviews:data.liveReviews,engineVersion:data.report.version,at:data.updatedAt,gate:performance(rows,data.updatedAt)};
}
export async function refresh(sql,old={},worker=false){
 const now=Math.floor(Date.now()/1000),golden={},blocked=[];
 async function scan(id){
  const prior=old.golden?.[id],seen=prior?.revision??-1;
  try{
   const result=worker?await readGolden(sql,id,seen):await sharedScan(sql,id,scanMarket,seen);
   golden[id]=result.data?{...compact(result.data,prior?.rows),revision:result.revision}:prior;
   if(result.failed||!golden[id]||now-golden[id].at>120)blocked.push(id);
  }catch{golden[id]=prior;blocked.push(id)}
 }
 const [snapshot,dxy]=await Promise.all([getFundamentalSnapshot({env:process.env}).catch(()=>null),
  history('DXY','1h',48).catch(()=>[])]);
 const dollar=measureDollarTrend(dxy,now);
 const fxNewsWindows=snapshot?goldNewsWindows(buildMacroContext(snapshot,now,'EURUSD').entryBlackouts??[],now):[];
 const [fx]=await Promise.all([scanPremium(old.fx,now,history,fxNewsWindows).then(f=>f===old.fx?resumePremiumHistory(f,now,history,fxNewsWindows):f),...verifiedGoldenMarkets.map(scan)]);
 const collect=(forex,books)=>[...(forex?.rows??[]),...Object.values(books??{}).flatMap(x=>x?.rows??[])];
 const cutoff=detailStart(now)<firstDay?firstDay:detailStart(now),cut=midnight(cutoff);
 const migrating=old.cutoff&&old.cutoff<='2026-12-21'&&cutoff>'2026-12-21';
 const saved=migrating?await dayBook(sql,null):null;
 const archiveRows=rows=>seasonRows(saved?board21({rows,at:now},saved).rows:rows);
 const batch=old.cutoff===cutoff?[]:archiveBatch(archiveRows(collect(old.fx,old.golden)),archiveRows(collect(fx,golden)),old.cutoff,cutoff);
 const historyVersion=batch.length?cutoff:old.historyVersion??null;
 const trim=book=>({...book,rows:seasonRows(book.rows).filter(s=>keepDetail(s,cut))});
 for(const id of Object.keys(golden))if(golden[id])golden[id]=trim(golden[id]);
 const recentFx=trim(fx);
 const rows=collect(recentFx,golden);
 const at=Math.floor(Date.now()/1000);
 const gates=Object.fromEntries(Object.entries(golden).map(([id,x])=>[id,x?.gate]));
 for(const [id,v] of Object.entries(fx.diagnostics)){
  gates[id]=v.gate;
  if(v.error)blocked.push(id);
 }
 const forecasts=[];
 for(const id of [...verifiedGoldenMarkets,...Object.keys(fx.diagnostics)]){
  if(blocked.includes(id))continue;
  const g=golden[id],info=fx.diagnostics[id];
  if(!g&&(!info?.last||at-info.last>1800))continue;
  const daily=g?.daily??fx.cache?.[id]?.['1d']?.bars??[];
  const macro=buildMacroContext(snapshot,at,byId[id]);
  const target=forecast(id,daily,g?.weekly,g?.quote??info?.quote,macro,dollar,at);
  if(target)forecasts.push(target);
 }
 const targets=outlookBook(old.outlook,forecasts,at);
 // A cold start can reconstruct historical entries. Never broadcast them as new.
 const published=new Set((old.free??[]).map(s=>s.id));
 const eligible=old.recoverySince?rows.filter(s=>published.has(s.id)||
  (activationTime(s)>=Math.max(old.recoverySince,at-300)&&s.createdAt>=old.recoverySince)):rows;
 const baseline=old.recoverySince&&old.freeQuota?.day===day(at)?old.freeQuota.ids.filter(id=>['reserve1','reserve2'].includes(id)):[];
 const {quota,...free}=distribute(seasonRows(old.free??[]),eligible,at,blocked,old.freeQuota);
 if(baseline.length){
  free.recoveryPending=baseline.length===2;
  free.released-=baseline.length;
  quota.debt=free.released?quota.debt:0;
 }
 const engines=Object.fromEntries(verifiedGoldenMarkets.map(id=>[id,golden[id]?.engineVersion??null]));
 const replay23=cutoff<='2026-12-23'?await step23(old.replay23,now,now*1000+43000):null;
 const retiredPremium=[...new Map([...(old.retiredPremium??[]),
   ...(old.fx?.rows??[]).filter(s=>!listed(s))].map(s=>[s.id,s])).values()];
 return {batch,checkpoint:{outlook:targets,retiredPremium,replay23,fx:recentFx,golden,free:free.rows,freeQuota:quota,cutoff,historyVersion},members:{targets,replay23:member23(replay23),liveReviews:{...golden.BTCUSDT?.liveReviews,...golden.XAUUSD?.liveReviews},at,engines,rows,gates,blocked,cutoff,historyVersion,
  backfill:historyProgress(fx.backfill),diagnostics:Object.fromEntries(Object.entries(fx.diagnostics).map(([k,{inputs,...info}])=>[k,info]))},public_feed:activeFeed({at,engines,...free,fxOutcomes:free.rows.filter(publicResult)})};
}
/** @param {((feed:any)=>void)|undefined} [onCommitted] */
export async function board(sql,kind,worker=false,scheduled=false,onCommitted=undefined){
 const feed=await readBoard(sql,kind,worker,scheduled,onCommitted);
 return visibleBoard(feed);
}
export function visibleBoard(feed){
 if(!feed)return feed;
 const result={...feed};
 for(const key of ['rows','targets','live23','fxOutcomes','blocked']){
  if(Array.isArray(result[key]))result[key]=result[key].filter(x=>listed(typeof x==='string'?{market:x}:x));
 }
 for(const key of ['gates','inputs','diagnostics']){
  if(result[key])result[key]=Object.fromEntries(Object.entries(result[key]).filter(([market])=>listed({market})));
 }
 if(result.backfill?.pairs){
  const pairs=Object.fromEntries(Object.entries(result.backfill.pairs).filter(([market])=>listed({market})));
  result.backfill={...result.backfill,pairs,total:premiumSymbols.length,checked:Object.values(pairs).filter(x=>x.ok).length};
 }
 return result;
}
import {symbols as premiumSymbols} from './premium.mjs';
async function readBoard(sql,kind,worker=false,scheduled=false,onCommitted=undefined){
 const external=process.env.GOLDEN_EXTERNAL_WORKER==='1';
 if(worker||!external||scheduled){
  const token=randomUUID();
  const [claim]=await sql`UPDATE sc_market_board SET owner_id=${token},lease_until=now()+interval '55 seconds'
   WHERE id=1 AND refresh_at<=now()
   AND (${!external||worker} OR refresh_at<=now()-interval '65 seconds') AND (lease_until IS NULL OR lease_until<=now()) RETURNING checkpoint->>'snapshotKey' AS version,checkpoint->>'freeBatch' AS batch`;
  if(claim){
   try{
    let previous=await cachedSnapshot('checkpoint',claim.version);
    if(!previous){
     const [state]=await sql`SELECT checkpoint FROM sc_market_board WHERE id=1 AND owner_id=${token}`;
     if(!state)throw Error('Lost market lease');
     previous=state.checkpoint??{};
    }
    // Outbox acknowledgement can happen after the snapshot commit.
    if(!claim.batch){delete previous.freePending;delete previous.freeBatch}
    const next=await refresh(sql,previous,worker);
    if(previous.recoverySince)next.checkpoint.recoverySince=previous.recoverySince;
    next.checkpoint.snapshotKey=token;
    const outcomes=next.public_feed.fxOutcomes;
    const archivedIds=new Set(previous?.freeArchived??[]);
    const key=s=>JSON.stringify([s.mode,s.market,s.id,s.sharedAt]);
    const pending=new Map((previous?.freePending??[]).filter(listed).map(s=>[key(s),s]));
    for(const s of outcomes)if(!archivedIds.has(key(s)))pending.set(key(s),s);
    next.checkpoint.freeArchived=outcomes.map(key);
    next.checkpoint.freePending=[...pending.values()];
    const batchId=pending.size?token:null;
    next.checkpoint.freeBatch=batchId;
    const result=await sql`WITH saved AS (UPDATE sc_market_board SET checkpoint=${JSON.stringify(next.checkpoint)}::jsonb,
     members=${JSON.stringify(next.members)}::jsonb,public_feed=${JSON.stringify(next.public_feed)}::jsonb,
     owner_id=NULL,lease_until=NULL,refresh_at=now()+interval '55 seconds'
     WHERE id=1 AND owner_id=${token} AND lease_until>now() RETURNING id),
     archived AS (INSERT INTO sc_market_results(cutoff,summary)
       SELECT ${next.checkpoint.cutoff}::date,${JSON.stringify(next.batch)}::jsonb FROM saved WHERE ${next.batch.length>0}
       RETURNING cutoff)
     SELECT id FROM saved`;
    // Only the winning lease owner can schedule a notification for a committed public snapshot.
    if(result.length&&onCommitted){try{onCommitted(next.public_feed)}catch(error){console.warn('FX scheduling',error.name)}}
    if(result.length&&batchId){
     // The persisted outbox survives timeouts and retries. Never erase a newer scan's batch.
     try{
      await sql`CREATE TABLE IF NOT EXISTS sc_free_outcomes (
       publication text PRIMARY KEY, result jsonb NOT NULL, saved_at timestamptz NOT NULL DEFAULT now())`;
      await sql`WITH archived AS (INSERT INTO sc_free_outcomes(publication,result)
       SELECT item->>'key',item->'row' FROM jsonb_array_elements(
        ${JSON.stringify([...pending].map(([key,row])=>({key,row})))}::jsonb) item
       ON CONFLICT(publication) DO NOTHING RETURNING publication)
       UPDATE sc_market_board SET checkpoint=checkpoint-'freePending'-'freeBatch'
       WHERE id=1 AND checkpoint->>'freeBatch'=${batchId} AND owner_id IS NULL`;
     }catch(error){console.warn('Free outcome archive pending',error.name)}
    }
    if(result.length){
     await Promise.all(['checkpoint','members','public_feed'].map(async slot=>{
      try{await rememberSnapshot(slot,token,encodeSnapshot(next[slot]))}catch{ /* durable copy remains in Neon */ }
     }));
    }
    if(result.length)return kind==='diagnostic'?{...next.members,inputs:next.checkpoint.fx.diagnostics}:next[kind];
   }catch(error){
    console.warn('Market update failed',error.name);
    await sql`UPDATE sc_market_board SET owner_id=NULL,lease_until=NULL,refresh_at=now()+interval '30 seconds' WHERE owner_id=${token}`;
   }
  }
 }
 if(kind==='diagnostic'){
  const [row]=await sql`SELECT members,checkpoint->'fx'->'diagnostics' AS inputs FROM sc_market_board WHERE id=1`;
  return row?.members?{...row.members,inputs:row.inputs}:null;
 }
 const [stamp]=await sql`SELECT checkpoint->>'snapshotKey' AS version FROM sc_market_board WHERE id=1`;
 const hit=await cachedSnapshot(kind,stamp?.version);
 if(hit)return kind==='public_feed'?activeFeed(hit):hit;
 const [row]=kind==='public_feed'?
  await sql`SELECT public_feed,checkpoint->>'snapshotKey' AS version FROM sc_market_board WHERE id=1`:
  await sql`SELECT members,checkpoint->>'snapshotKey' AS version FROM sc_market_board WHERE id=1`;
 if(row?.version&&row[kind])await rememberSnapshot(kind,row.version,encodeSnapshot(row[kind]));
 return kind==='public_feed'?activeFeed(row?.[kind]):row?.[kind];
}

export function filterDiagnostic(data,scope){
 if(!data)return data;
 if(scope==='premium'){
  const isFx=id=>byId[id]?.category==='Forex';
  return {replay23:data.replay23,at:data.at,cutoff:data.cutoff,historyVersion:data.historyVersion,
   rows:(data.rows??[]).filter(s=>s.engine==='Premium'||isFx(s.market)),
   gates:Object.fromEntries(Object.entries(data.gates??{}).filter(([k])=>isFx(k))),
   blocked:(data.blocked??[]).filter(isFx),
   backfill:data.backfill,diagnostics:data.diagnostics,inputs:data.inputs};
 }
 if(scope==='golden'){
  const isGolden=id=>verifiedGoldenMarkets.includes(id);
  return {replay23:data.replay23,at:data.at,cutoff:data.cutoff,historyVersion:data.historyVersion,engines:data.engines,liveReviews:data.liveReviews,
   rows:(data.rows??[]).filter(s=>s.engine==='Golden'||isGolden(s.market)),
   gates:Object.fromEntries(Object.entries(data.gates??{}).filter(([k])=>isGolden(k))),
   blocked:(data.blocked??[]).filter(isGolden)};
 }
 return data;
}
export async function readResults(sql,version){
 const archiveKey=version+'/'+Math.floor(Date.now()/60000);
 const cached=await cachedSnapshot('results',archiveKey);
 if(cached)return cached;
 const batches=await sql`SELECT cutoff::text AS stamp,summary FROM sc_market_results WHERE cutoff<=${version}::date ORDER BY cutoff`;
 if(batches.at(-1)?.stamp!==version)throw Error('Incomplete summary');
 const rows=batches.flatMap(b=>b.summary).filter(s=>s.date>=firstDay&&listed(s));
 await rememberSnapshot('results',archiveKey,encodeSnapshot(rows));
 return rows;
}
