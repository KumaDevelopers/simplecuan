import type {NextRequest} from 'next/server';
import {database} from '../../../server/member-auth';
import {dayStatus,runDayPair} from '../../../server/day21-store.mjs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const headers={'Cache-Control':'no-store'};
 const symbol=req.nextUrl.searchParams.get('symbol');
 if(symbol!=='BTCUSDT'&&symbol!=='XAUUSD')return Response.json({error:'Pair tidak tersedia.'},{status:400,headers});
 const sql=database();
 // Fixed historical date and pair, database lease limits execution. Never expose signal entries.
 const result:{state:string;error?:string;rows?:{replayCoverage?:string}[]}=sql?(req.nextUrl.searchParams.get('scheduled')==='1'?await runDayPair(sql,symbol):await dayStatus(sql,symbol)):
 {state:'retry',error:'Database unavailable',rows:undefined};
 const {state,error,rows}=result;
 return Response.json({symbol,state,ready:state==='ready',error,count:rows?.length,coverage:rows?.find(r=>r.replayCoverage)?.replayCoverage,version:symbol==='BTCUSDT'?'4.6.57':'4.6.64',build:'rollback-4657-4646-dec22',day:'2026-12-21'},{headers});
}
