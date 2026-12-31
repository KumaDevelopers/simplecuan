import {firstDay,inSeason,seasonRows} from '../../../lib/market-december.mjs';
import {automatic23} from '../../../lib/replay23.mjs';
import {dayBook} from '../../../server/day21-store.mjs';
import {board21} from '../../../lib/day21.mjs';
import {after} from 'next/server';
import {telegram} from '../../../server/orlena.mjs';
import {afterMarketCommit} from '../../../server/market-fx-notify.mjs';
import {withForexArchive} from '../../../server/forex-archive.mjs';
import type { NextRequest } from 'next/server';
import {database,memberDenied} from '../../../server/member-auth';
import {board,filterDiagnostic,readResults} from '../../../server/market-board.mjs';
import {readFx22} from '../../../server/fx22-view.mjs';
import {history} from '../../../server/golden-shared.mjs';
export const maxDuration=60;
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const job=!!process.env.CRON_SECRET&&req.headers.get('authorization')==='Bearer '+process.env.CRON_SECRET;
 if(!job){const denied=await memberDenied(req);if(denied)return denied}
 const headers={'Cache-Control':'private, no-store'};
 try{
  if(!job&&req.nextUrl.searchParams.has('fx22'))return Response.json(await readFx22(history),{headers});
  const sql=database();
  if(!sql)throw Error();
  const archive=req.nextUrl.searchParams.get('history');
  if(!job&&archive!==null){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(archive))return Response.json({error:'Tanggal tidak valid.'},{headers,status:400});
   return Response.json({version:archive,rows:await readResults(sql,archive)},{headers});
  }
  const diagParam=req.nextUrl.searchParams.get('diagnostic');
  const isDiag=req.nextUrl.searchParams.has('diagnostic');
  const data=await board(sql,isDiag?'diagnostic':'members',false,true,process.env.SC_RECOVERY_DATABASE_URL?undefined:afterMarketCommit(sql,after,telegram));
  const book=await dayBook(sql,after);
  const view=data?{...board21(data,book),pending21:!book?.BTCUSDT}:data;
  const scoped=automatic23(view);
  const merged=withForexArchive(scoped);
  if(merged?.rows)merged.rows=seasonRows([...merged.rows,...(merged.live23??[])]);
  if(isDiag&&!job&&merged){
   const name=diagParam==='golden'?'Golden':'Premium';
   return Response.json(filterDiagnostic(merged,diagParam),{headers:{...headers,'Content-Disposition':'attachment; filename="Azusa-'+name+'-diagnostic.json"'}});
  }
  return Response.json(job?{at:data?.at}:merged??{error:'Menunggu pemindaian.'},{headers,status:data?200:503});
 }catch{return Response.json({error:'Signal Market belum tersedia.'},{headers,status:503})}
}
