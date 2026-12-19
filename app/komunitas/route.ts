import {database} from '../../server/member-auth';
export const dynamic='force-dynamic';
export async function GET(){
 let url=process.env.SIMPLECUAN_TELEGRAM_GROUP||'';
 try{
  const sql=database();
  if(sql){
   const [config]=await sql`SELECT group_url FROM sc_bot_config LIMIT 1`;
   url=config?.group_url||url;
  }
 }catch{}
 if(!/^https:\/\/t\.me\/[+A-Za-z0-9_-]+$/.test(url)){
  return new Response('Tautan SimpleCuan Chat belum tersedia. Hubungi admin SimpleCuan.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
 }
 return new Response(null,{status:302,headers:{Location:url,'Cache-Control':'no-store'}});
}
