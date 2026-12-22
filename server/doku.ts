import {randomUUID,createHash} from 'node:crypto';
import {database} from './member-auth';
import {signature,paymentStatus,checkoutUrl} from '../lib/doku.mjs';
export type DokuOrder={id:string;plan:string;amount:number;mode:string;kind:'signup'|'renewal';owner_username:string|null;customer_name:string;customer_email:string;customer_phone:string;status:string;request_id:string;checkout_url:string|null;created_at:string;paid_at:string|null;completed_at:string|null;initiated_at:string|null;token_hash:string;requested_username?:string|null;requested_hash?:string|null;requested_vault?:string|null};
export const hashToken=(value:string)=>createHash('sha256').update(value).digest('hex');
export function dokuConfig(){
 const clientId=process.env.DOKU_CLIENT_ID?.trim(),secret=process.env.DOKU_SECRET_KEY?.trim(),mode=process.env.DOKU_MODE;
 if(!clientId||!secret||!['production','sandbox'].includes(mode||''))return null;
 if((process.env.VERCEL_ENV==='production'&&mode!=='production')||(process.env.VERCEL_ENV==='preview'&&mode==='production'))return null;
 try{const url=new URL(process.env.SIMPLECUAN_URL||'');if(url.protocol!=='https:'||url.pathname!=='/'||url.username||url.password||url.search||url.hash)return null;
 return {clientId,secret,mode:mode as 'production'|'sandbox',origin:url.origin,host:mode==='production'?'https://api.doku.com':'https://api-sandbox.doku.com'};}catch{return null;}
}
type Config=NonNullable<ReturnType<typeof dokuConfig>>;
async function dokuFetch(config:Config,target:string,body?:string,requestId:string=randomUUID()){
 const timestamp=new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
 return fetch(config.host+target,{method:body===undefined?'GET':'POST',headers:{'Client-Id':config.clientId,'Request-Id':requestId,'Request-Timestamp':timestamp,Signature:signature({clientId:config.clientId,requestId,timestamp,target,body,secret:config.secret}),'Content-Type':'application/json',Accept:'application/json'},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
}
export function publicOrder(o:DokuOrder){return {signupPrepared:!!o.requested_hash,requestedUsername:o.requested_username??null,manual:o.mode==="manual",customer:o.mode==="manual"?o.customer_name:undefined,id:o.id,plan:o.plan,amount:Number(o.amount),kind:o.kind,status:o.status,checkout_url:checkoutUrl(o.checkout_url),created_at:o.created_at,paid_at:o.paid_at,completed_at:o.completed_at,username:o.status==='completed'?o.owner_username:null};}
export async function startDoku(order:DokuOrder,config:Config){
 const sql=database();if(!sql||order.mode!==config.mode)throw Error('Pembayaran tidak tersedia.');
 if(order.status==='pending'&&checkoutUrl(order.checkout_url))return checkoutUrl(order.checkout_url)!;
 // An uncertain initiation must never create a second payable invoice. Admin can check status.
 const rows=await sql`UPDATE sc_doku_orders SET status='pending',initiated_at=now(),next_check_at=now()+interval '60 seconds' WHERE id=${order.id} AND mode=${config.mode} AND status='reserved' AND created_at>=now()-interval '10 minutes' RETURNING id`;
 if(!rows.length)throw Error('Pesanan sudah diproses atau reservasi habis. Periksa status pembayaran.');
 const callback=config.origin+'/checkout?order='+order.id;
 const methods=process.env.DOKU_PAYMENT_METHOD_TYPES?.split(',').map(v=>v.trim()).filter(v=>/^[A-Z0-9_]+$/.test(v))||[];
 const body=JSON.stringify({order:{amount:Number(order.amount),invoice_number:order.id,currency:'IDR',callback_url:callback,callback_url_result:callback,auto_redirect:true,language:'ID',recover_abandoned_cart:false,disable_retry_payment:false},payment:{payment_due_date:60,type:"SALE",...(methods.length?{payment_method_types:methods}:{})},customer:{name:order.customer_name,email:order.customer_email,phone:order.customer_phone}});
 const response=await dokuFetch(config,'/checkout/v1/payment',body,order.request_id);
 if(!response.ok)throw Error('DOKU belum mengembalikan tautan pembayaran. Simpan nomor pesanan dan periksa status; jangan membayar dua kali.');
 const data=await response.json();
 if(data.response?.order?.invoice_number!==order.id||Number(data.response?.order?.amount)!==Number(order.amount))throw Error('DOKU belum mengembalikan rincian pesanan yang sesuai.');
 const url=checkoutUrl(data.response?.payment?.url);
 if(!url)throw Error('Tautan DOKU tidak valid. Periksa status pesanan.');
 await sql`UPDATE sc_doku_orders SET checkout_url=${url} WHERE id=${order.id}`;return url;
}
export async function applyDokuResult(order:DokuOrder,data:unknown){
 const sql=database();if(!sql)throw Error('Database tidak tersedia.');
 const status=paymentStatus(data,order);
 if(status==='SUCCESS'){const [row]=await sql`SELECT sc_doku_paid(${order.id},${order.mode},${Number(order.amount)}) AS status`;return String(row?.status||'review');}
 if(status==='EXPIRED'){await sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL WHERE id=${order.id} AND status='pending' AND paid_at IS NULL`;}
 if(status==='REFUNDED'){await sql`UPDATE sc_doku_orders SET status='refunded',reserved_slot=NULL WHERE id=${order.id} AND status IN ('pending','paid','completed','review')`;}
 return status;
}
export async function checkDoku(order:DokuOrder,config:Config){
 const sql=database();if(!sql||order.mode!==config.mode||!order.initiated_at)return;
 if(!['pending','expired','review'].includes(order.status))return;
 const rows=await sql`UPDATE sc_doku_orders SET next_check_at=now()+interval '60 seconds' WHERE id=${order.id} AND next_check_at<=now() RETURNING id`;
 if(!rows.length)return;
 const response=await dokuFetch(config,'/orders/v1/status/'+order.id);
 if(response.status===404)return;
 if(!response.ok)throw Error('Status DOKU belum tersedia. Coba lagi nanti.');
 await applyDokuResult(order,await response.json());
}
