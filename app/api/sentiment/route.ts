import type {NextRequest} from 'next/server';
import {memberDenied} from '../../../server/member-auth';
import {history} from '../../../server/market-feed.mjs';
import {frames,byId} from '../../../lib/instruments.mjs';
import {sentiment,symbols,periods} from '../../../lib/sentiment.mjs';
import {cacheUntil} from '../../../lib/sentiment-timing.mjs';

export const dynamic='force-dynamic';
export const maxDuration=30;
type Result=ReturnType<typeof sentiment>;
type Entry={until:number,task:Promise<Result>};
const cache=new Map<string,Entry>();
function load(symbol:string,tf:string,now:number):Entry{
 const key=symbol+'/'+tf,old=cache.get(key);
 if(old&&old.until>now)return old;
 // until tak terbatas selama masih diambil, supaya request bersamaan berbagi satu fetch.
 const entry={until:Infinity,task:history(symbol,tf,101).then(bars=>sentiment(bars,tf,now)).catch(()=>null)};
 cache.set(key,entry);
 void entry.task.then(row=>{entry.until=cacheUntil(row,frames[tf as keyof typeof frames],now)});
 return entry;
}
export async function GET(req:NextRequest){
 const denied=await memberDenied(req);if(denied)return denied;
 const symbol=req.nextUrl.searchParams.get('symbol')??'XAUUSD';
 if(!symbols.includes(symbol))return Response.json({error:'Market tidak tersedia.'},{status:400});
 const at=Math.floor(Date.now()/1000);
 // Cek latar belakang (notifikasi) melewati M1: paling sering berubah dan paling mahal.
 const alert=req.nextUrl.searchParams.get('scope')==='alert';
 const entries=periods.map(tf=>alert&&tf==='1m'?null:load(symbol,tf,at));
 const rows=await Promise.all(entries.map(entry=>entry?.task??null));
 const next=Math.max(0,Math.min(...entries.flatMap(entry=>entry?[entry.until-at]:[])));
 return Response.json({symbol,at,next,source:byId[symbol].category==='Crypto'?'Binance Spot':'biquote MT5',rows},{headers:{'Cache-Control':'private, no-store'}});
}
