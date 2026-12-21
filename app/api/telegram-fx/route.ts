import {createHash,timingSafeEqual} from 'node:crypto';
import {database} from '../../../server/member-auth';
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
 const sql=database();
 if(!sql)return reply({error:'Database unavailable'},503);
 try{
  // The existing board lease limits scan concurrency. If an external worker
  // owns the scan, board reads its persisted public feed instead.
  const feed=await board(sql,'public_feed');
  const result=await publishFx(sql,feed,telegram);
  return reply(result,result.failed?503:200);
 }catch{return reply({error:'FX belum dapat dipublikasikan'},503);}
}
