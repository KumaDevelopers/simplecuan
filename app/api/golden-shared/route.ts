import {verifiedGoldenMarkets} from '../../../lib/golden-market-access.mjs';
import {dayBook} from '../../../server/day21-store.mjs';
import type {NextRequest} from 'next/server';
import {database,memberDenied} from '../../../server/member-auth';
import {sharedScan,readGolden} from '../../../server/golden-store.mjs';
async function compute(symbol:string,prior:unknown){
 const {scanMarket}=await import('../../../server/golden-shared.mjs');
 return scanMarket(symbol,prior);
}

export const dynamic='force-dynamic';
export const runtime='nodejs';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;
 const job=!!secret && req.headers.get('authorization')==='Bearer '+secret;
 if(!job){
   const denied=await memberDenied(req);
   if(denied)return denied;
 }
 const symbol=req.nextUrl.searchParams.get('symbol');
 if(!symbol||!verifiedGoldenMarkets.includes(symbol))return Response.json({error:'Pair tidak tersedia.'},{status:400,headers});
 try{
   const sql=database();
   if(!sql)throw Error('Database unavailable');
   const seen=Number(req.nextUrl.searchParams.get('revision'));
   const book=job?null:await dayBook(sql,null);
   const cursor=book?.[symbol]&&req.nextUrl.searchParams.get('adjusted21')!=='1'?-1:Number.isSafeInteger(seen)?seen:-1;
   const external=process.env.GOLDEN_EXTERNAL_WORKER==='1';
   const result=external?await readGolden(sql,symbol,cursor,job):await sharedScan(sql,symbol,compute,cursor,job);
   const {revision,data,failed}=result;
   if(job)return Response.json({symbol,revision,failed},{status:failed?503:200,headers});
   if(!revision)return Response.json({revision,failed},{status:failed?503:202,headers});
   if(data){
     // Keep server-only input history out of the member response.
     if(book?.[symbol]&&data.replayReport)data.replayReport.adjusted21=book[symbol];
     delete data.btcMemo;
     delete data.observations;
     delete data.dollarObservations;
   }
   return Response.json({revision,data,failed},{headers});
 }catch{
   return Response.json({error:'Sinkronisasi Golden belum tersedia.'},{status:503,headers});
 }
}
