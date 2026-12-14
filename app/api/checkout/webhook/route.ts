import {database} from '../../../../server/member-auth';
import {dokuConfig,applyDokuResult,type DokuOrder} from '../../../../server/doku';
import {verifiedNotification,validInvoice,paymentStatus} from '../../../../lib/doku.mjs';
import {fail,privateJson} from '../../../../server/editorial';
export const maxDuration=20;
export async function POST(request:Request){
 try{
 const config=dokuConfig(),sql=database();if(!config||!sql)return fail('Unavailable',503);
 if(Number(request.headers.get('content-length'))>64000)return fail('Too large',413);
 const raw=await request.text();if(raw.length>64000)return fail('Too large',413);
 if(!verifiedNotification(request.headers,raw,'/api/checkout/webhook',config))return fail('Invalid signature',403);
 let data;try{data=JSON.parse(raw);}catch{return fail('Invalid JSON',400);}
 const id=data?.order?.invoice_number;if(!validInvoice(id))return privateJson({ok:true});
 const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${id} AND mode=${config.mode}`;if(!row)return privateJson({ok:true});
 const order=row as DokuOrder;if(!paymentStatus(data,order))return fail('Mismatched payment',400);
 await applyDokuResult(order,data);return privateJson({ok:true});
 }catch{return fail('Retry notification',503);}
}
