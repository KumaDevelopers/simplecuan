import {database} from '../../../server/member-auth';
import {monthly} from '../../../server/free-report.mjs';
import {day} from '../../../lib/market-policy.mjs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const now=Math.floor(Date.now()/1000),month=new URL(req.url).searchParams.get('month')??'';
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'2026-12'||month>day(now).slice(0,7))return Response.json({error:'Bulan tidak valid'},{status:400});
 try{
  const sql=database();
  if(!sql)throw Error();
  return Response.json(await monthly(sql,month,now),{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Rekap belum tersedia'},{status:503})}
}
