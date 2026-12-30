import {autoRecap} from '../../../server/free-report.mjs';
import {dayBook} from '../../../server/day21-store.mjs';
import {after} from 'next/server';
import {refreshFomcFormat,syncNews} from '../../../server/telegram-fx.mjs';
import {telegram} from '../../../server/orlena.mjs';
import {afterMarketCommit} from '../../../server/market-fx-notify.mjs';
import {database} from '../../../server/member-auth';
import {board} from '../../../server/market-board.mjs';
export const maxDuration=60;
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const headers={'Cache-Control':'no-store, max-age=0'};
 try{
  const sql=database();
  if(!sql)throw Error();
  if(new URL(request.url).searchParams.get('run')==='format-fomc-7'){
   return Response.json({format:await refreshFomcFormat(sql,telegram)},{headers});
  }
  // Keep news scheduling independent of price updates and cached market scans.
  if(new URL(request.url).searchParams.get('scheduled')==='1'){
   after(async()=>{try{await syncNews(sql,telegram)}catch{console.warn('News sync pending')}});
  }
  const feed=await board(sql,'public_feed',false,true,afterMarketCommit(sql,after,telegram));
  if(feed){
   after(async()=>{try{await autoRecap(sql,telegram)}catch{console.warn('Weekly FX recap unavailable')}});
   await dayBook(sql,after);
  }
  if(feed){const {fxOutcomes,...visible}=feed;return Response.json({...visible,version:"BTC-4.6.72_XAU-4.6.46",build:"free-pl-r15",premiumVersion:"4.6.73"},{headers});}
 }catch{}
 return Response.json({error:'Sinyal belum tersedia.'},{headers,status:503});
}
