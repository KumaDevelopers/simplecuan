import {createHash,timingSafeEqual} from 'node:crypto';
import {signalDatabase} from '../../../server/recovery-signals';
import {activeFeed} from '../../../lib/market-policy.mjs';
import {board} from '../../../server/market-board.mjs';
import {telegram} from '../../../server/orlena.mjs';
import {publishFx,fxRoom} from '../../../server/telegram-fx.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const hash=(s:string)=>createHash('sha256').update(s).digest();
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET;
 if(!secret||!timingSafeEqual(hash(req.headers.get('authorization')??''),hash('Bearer '+secret)))return reply({error:'Unauthorized'},401);
 if(!fxRoom()||!process.env.ORLENA_TOKEN)return reply({error:'FX belum dikonfigurasi'},503);
 const sql=signalDatabase();
 if(!sql)return reply({error:'Database unavailable'},503);
 try{
  // Read committed public data; the market scheduler separately performs scans.
  const [row]=await sql`SELECT public_feed FROM sc_market_board WHERE id=1`;
  const cached=activeFeed(row?.public_feed);
  const feed=cached&&Number.isFinite(cached.at)&&Math.floor(Date.now()/1000)-cached.at<125?cached:await board(sql,'public_feed',false,true);
  const result=await publishFx(sql,feed,telegram);
  return reply(result,!result.enabled||result.failed?503:200);
 }catch{return reply({error:'FX belum dapat dipublikasikan'},503);}
}
