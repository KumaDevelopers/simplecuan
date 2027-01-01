import {send} from '@vercel/queue';
import {nextScan} from '../../../server/market-clock.mjs';
let armed=0;
import {autoRecap} from '../../../server/free-report.mjs';
import {dayBook} from '../../../server/day21-store.mjs';
import {after} from 'next/server';
import {syncNews} from '../../../server/telegram-fx.mjs';
import {telegram} from '../../../server/orlena.mjs';
import {afterMarketCommit} from '../../../server/market-fx-notify.mjs';
import {signalDatabase,recoveryEnabled} from '../../../server/recovery-signals';
import {board} from '../../../server/market-board.mjs';
export const maxDuration=60;
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const headers={'Cache-Control':'no-store, max-age=0'};
 try{
  const sql=signalDatabase();
  if(!sql)throw Error();
  const scheduled=new URL(request.url).searchParams.get('scheduled')==='1';
  if(process.env.VERCEL_ENV==='production'&&(scheduled||request.headers.get('user-agent')?.startsWith('vercel-cron'))){
   const {slot,options}=nextScan(Date.now()/1000);
   try{
    if(armed!==slot){
     await send('market-clock',{slot},options);
     armed=slot;
    }
    Object.assign(headers,{'X-Next-Scan':String(slot)});
   }catch(err){console.error('Clock enqueue failed',err instanceof Error?err.name:'unknown')}
  }
  // Keep news scheduling independent of price updates and cached market scans.
  if(scheduled&&!recoveryEnabled()){
   after(async()=>{try{await syncNews(sql,telegram)}catch{console.warn('News sync pending')}});
  }
  const notify=afterMarketCommit(sql,after,telegram);
  let committed=false;
  const feed=await board(sql,'public_feed',false,true,(snapshot:any)=>{
   committed=true;
   notify(snapshot);
  });
  if(feed){
   // A different request may have won the lease. Delivery keys prevent duplicate posts.
   if(scheduled&&!committed&&Number.isFinite(feed.at)&&Math.abs(Date.now()/1000-feed.at)<125)notify(feed);
   if(!recoveryEnabled())after(async()=>{try{await autoRecap(sql,telegram)}catch{console.warn('Weekly FX recap unavailable')}});
   if(!recoveryEnabled())await dayBook(sql,after);
  }
  if(feed){const {fxOutcomes,...visible}=feed;return Response.json({...visible,version:"BTC-"+(feed.engines?.BTCUSDT??"4.6.72")+"_XAU-"+(feed.engines?.XAUUSD??"4.6.46"),build:recoveryEnabled()?"emergency-r20":"neon-cache-r19",premiumVersion:"4.6.73"},{headers});}
 }catch{}
 return Response.json({error:'Sinyal belum tersedia.'},{headers,status:503});
}
