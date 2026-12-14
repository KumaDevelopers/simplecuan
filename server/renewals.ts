import {database} from './member-auth';
import {paidTransaction} from '../lib/membership.mjs';
export type Order={id:string;username:string;plan:string;amount:number;provider:string;status:string;checkout_url:string|null;created_at:string;paid_at:string|null};
export function paymentConfig(){
 const key=process.env.MIDTRANS_SERVER_KEY?.trim(),mode=process.env.MIDTRANS_MODE;
 if(!key||(mode!=='production'&&mode!=='sandbox')||(mode==='sandbox'&&process.env.VERCEL_ENV==='production'))return null;
 const provider=mode==='production'?'midtrans':'midtrans_sandbox';
 return {provider,host:mode==='production'?'app.midtrans.com':'app.sandbox.midtrans.com',api:mode==='production'?'api.midtrans.com':'api.sandbox.midtrans.com',auth:'Basic '+Buffer.from(key+':').toString('base64')};
}
export async function startCheckout(order:Order){
 const config=paymentConfig();if(!config||config.provider!==order.provider)throw Error('Pembayaran online belum tersedia.');
 if(order.checkout_url)return order.checkout_url;
 const response=await fetch(`https://${config.host}/snap/v1/transactions`,{method:'POST',headers:{Authorization:config.auth,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({transaction_details:{order_id:order.id,gross_amount:order.amount},item_details:[{id:order.plan,price:order.amount,quantity:1,name:'SimpleCuan Member '+order.plan}]}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Halaman pembayaran belum dapat dibuat. Coba kembali atau minta admin memeriksa pesanan.');
 const data=await response.json();const url=new URL(data.redirect_url);
 if(url.protocol!=='https:'||url.hostname!==config.host||url.username||url.password||url.port)throw Error('Tautan pembayaran tidak valid.');
 const sql=database();if(!sql)throw Error('Database tidak tersedia.');
 await sql`UPDATE sc_renewal_orders SET checkout_url=${url.href} WHERE id=${order.id} AND status='pending'`;
 return url.href;
}
export async function reconcileOrder(order:Order){
 const sql=database(),config=paymentConfig();if(!sql||!config||config.provider!==order.provider)throw Error('Pembayaran online belum tersedia.');
 const response=await fetch(`https://${config.api}/v2/${encodeURIComponent(order.id)}/status`,{headers:{Authorization:config.auth,Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(9000)});
 if(response.status===404)return order.status;
 if(!response.ok)throw Error('Status pembayaran belum bisa diperiksa.');
 const data=await response.json();
 if(String(data.status_code)==='404')return order.status;
 if(data.order_id!==order.id||data.currency!=='IDR'||Number(data.gross_amount)!==Number(order.amount))throw Error('Rincian pembayaran tidak cocok.');
 if(paidTransaction(data,order)){
   const [row]=await sql`SELECT sc_apply_renewal(${order.id},${order.provider}) AS status`;
   return String(row?.status||'review');
 }
 if(['cancel','deny','expire','failure'].includes(data.transaction_status)&&order.status==='pending'){
  await sql`UPDATE sc_renewal_orders SET status='cancelled' WHERE id=${order.id} AND status='pending'`;return 'cancelled';
 }
 // Refund or disputed payment: flag for admin review, never apply a second time.
 if(['refund','partial_refund','chargeback','partial_chargeback'].includes(data.transaction_status)){
  await sql`UPDATE sc_renewal_orders SET status='review' WHERE id=${order.id} AND status='paid'`;return 'review';
 }
 return order.status;
}
