import {database} from '../../../server/member-auth';
import {processUpdate,ready,validSecret} from '../../../server/orlena.mjs';
export const maxDuration=60;
export const runtime='nodejs';
export async function POST(req:Request){
 if(!ready()||!validSecret(req.headers.get('x-telegram-bot-api-secret-token')))return new Response(null,{status:403});
 const sql=database();
 if(!sql)return new Response(null,{status:503});
 const u=await req.json().catch(()=>null);
 if(!Number.isSafeInteger(u?.update_id))return new Response(null,{status:400});
 if(!u.chat_member&&!u.callback_query&&!u.message?.text?.startsWith("/"))return Response.json({ok:true});
 try{
  const rows=await sql`INSERT INTO sc_bot_updates(id) VALUES(${u.update_id}) ON CONFLICT DO NOTHING RETURNING id`;
  if(rows.length){
   try{await processUpdate(sql,u);}
   catch(e){
    if(![400,403].includes(Number((e as {status?:number}).status))){
     await sql`DELETE FROM sc_bot_updates WHERE id=${u.update_id}`;
     throw e;
    }
   }
   if(u.update_id%250===0)await sql`DELETE FROM sc_bot_updates WHERE received_at<now()-interval '7 days'`;
  }
  return Response.json({ok:true});
 }catch{return new Response(null,{status:503});}
}
