import {createHash,timingSafeEqual} from 'node:crypto';
import {database} from '../../../../server/member-auth';
import {paymentConfig,reconcileOrder,type Order} from '../../../../server/renewals';
import {readInput,privateJson,fail} from '../../../../server/editorial';
export const maxDuration=20;
export async function POST(request:Request){
 try{
  const data=await readInput(request),sql=database(),config=paymentConfig();
  if(!data||!sql||!config||typeof data.order_id!=='string'||!/^sc-[a-f0-9-]{36}$/.test(data.order_id))return fail('Invalid notification',400);
  const secret=process.env.MIDTRANS_SIGNATURE_SECRET?.trim();
  if(secret){const signature=typeof data.signature_key==='string'?data.signature_key:'';const expected=createHash('sha512').update(data.order_id+String(data.status_code)+String(data.gross_amount)+secret).digest('hex');if(!/^[0-9a-f]{128}$/i.test(signature)||!timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(expected,'hex')))return fail('Invalid signature',403);}
  const [record]=await sql`SELECT * FROM sc_renewal_orders WHERE id=${data.order_id} AND provider=${config.provider}`;
  if(!record)return privateJson({ok:true});
  // Never trust callback fields as proof of payment. Query Midtrans directly.
  await reconcileOrder(record as Order);return privateJson({ok:true});
 }catch{return fail('Notification not processed; retry.',503);}
}
