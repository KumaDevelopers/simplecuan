import {database} from '../../../server/member-auth';
import {board} from '../../../server/market-board.mjs';
export const maxDuration=60;
export async function GET(req:Request){
 const scheduled=new URL(req.url).searchParams.get("scheduled")==="1";
 const headers={'Cache-Control':scheduled?'no-store':'public, s-maxage=30, stale-while-revalidate=10'};
 try{
  const sql=database();
  if(!sql)throw Error();
  const feed=await board(sql,'public_feed',false,scheduled);
  if(feed){const {fxOutcomes,...visible}=feed;return Response.json({...visible,version:"4.6.61"},{headers});}
 }catch{}
 return Response.json({error:'Sinyal belum tersedia.'},{status:503});
}
