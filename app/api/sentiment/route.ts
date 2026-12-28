import type {NextRequest} from 'next/server';
import {memberDenied} from '../../../server/member-auth';
import {history} from '../../../server/golden-shared.mjs';
import {frames,byId} from '../../../lib/instruments.mjs';
import {sentiment,symbols,periods} from '../../../lib/sentiment.mjs';

export const dynamic='force-dynamic';
export const maxDuration=30;
type Result=ReturnType<typeof sentiment>;
const cache=new Map<string,{until:number,task:Promise<Result>}>();
function load(symbol:string,tf:string,now:number){
 const key=symbol+'/'+tf,old=cache.get(key);
 if(old&&old.until>now)return old.task;
 const task=history(symbol,tf,101).then(bars=>sentiment(bars,tf,now)).catch(()=>null);
 const entry={until:now+20,task};
 cache.set(key,entry);
 void task.then(row=>{
  if(row&&!row.stale)entry.until=Math.max(now+15,Math.min(now+3600,row.end+frames[tf as keyof typeof frames]+2));
 });
 return task;
}
export async function GET(req:NextRequest){
 const denied=await memberDenied(req);if(denied)return denied;
 const symbol=req.nextUrl.searchParams.get('symbol')??'XAUUSD';
 if(!symbols.includes(symbol))return Response.json({error:'Market tidak tersedia.'},{status:400});
 const at=Math.floor(Date.now()/1000);
 const rows=await Promise.all(periods.map(tf=>load(symbol,tf,at)));
 return Response.json({symbol,at,source:byId[symbol].category==='Crypto'?'Binance Spot':'biquote MT5',rows},{headers:{'Cache-Control':'private, no-store'}});
}
