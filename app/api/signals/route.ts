import {database} from '../../../server/member-auth';
import {board} from '../../../server/market-board.mjs';
export const maxDuration=60;
export async function GET(){
 const headers={'Cache-Control':'public, s-maxage=30, stale-while-revalidate=10'};
 try{
  const sql=database();
  if(!sql)throw Error();
  const feed=await board(sql,'public_feed');
  if(feed){const {fxOutcomes,...visible}=feed;return Response.json(visible,{headers});}
 }catch{}
 return Response.json({error:'Sinyal belum tersedia.'},{status:503});
}
