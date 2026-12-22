import type {NextRequest} from 'next/server';
import {database,memberDenied} from '../../../server/member-auth';
import {dayBook} from '../../../server/day21-store.mjs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const denied=await memberDenied(req);
 if(denied)return denied;
 const symbol=req.nextUrl.searchParams.get('symbol');
 if(symbol!=='BTCUSDT'&&symbol!=='XAUUSD')return Response.json({error:'Pair tidak tersedia.'},{status:400});
 const sql=database();
 const book=sql?await dayBook(sql,null):null;
 return Response.json({symbol,ready:!!book,version:'4.6.64',day:'2026-12-21'},{headers:{'Cache-Control':'private, no-store'}});
}
