import type {NextRequest} from 'next/server';
import {randomUUID} from 'node:crypto';
import {database,sessionState} from '../../../server/member-auth';
import {sameOrigin} from '../../../server/admin-auth';
import {adminAccess,fail,privateJson,readInput} from '../../../server/editorial';
import {paymentConfig,reconcileOrder,startCheckout,type Order} from '../../../server/renewals';
import {getPlan} from '../../../lib/membership.mjs';
export const dynamic='force-dynamic';
export const maxDuration=20;
export async function GET(request:NextRequest){
 try{
  const state=await sessionState(request),sql=database();if(!state.user||!sql)return fail('Masuk terlebih dahulu.',401);
  if(state.user.role==='admin')return privateJson({orders:await sql`SELECT * FROM sc_renewal_orders ORDER BY created_at DESC LIMIT 100`,online:!!paymentConfig()});
  const orders=await sql`SELECT * FROM sc_renewal_orders WHERE username=${state.user.username} ORDER BY created_at DESC LIMIT 20`;
  return privateJson({orders,online:!!paymentConfig()});
 }catch{return fail('Riwayat paket belum tersedia.');}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return fail('Asal permintaan tidak valid.',403);
 try{
  const data=await readInput(request),state=await sessionState(request),sql=database();
  if(!data||!sql||!state.user)return fail('Masuk terlebih dahulu.',401);
  const {username,role}=state.user;
  if(role==='admin'){
   const admin=await adminAccess(request);if(admin instanceof Response)return admin;
   if(typeof data.id!=='string'||!/^sc-[a-f0-9-]{36}$/.test(data.id))return fail('Pesanan tidak valid.',400);
   const [record]=await sql`SELECT * FROM sc_renewal_orders WHERE id=${data.id}`;if(!record)return fail('Pesanan tidak ditemukan.',404);
   const order=record as Order;
   if(data.action==='approve'&&order.provider==='manual'){
    const [row]=await sql`SELECT sc_apply_renewal(${order.id},'manual') AS status`;
    return row?.status==='paid'?privateJson({status:'paid'}):fail('Pesanan belum dapat diaktifkan. Periksa status akun.',409);
   }
   if(data.action==='cancel'&&order.provider==='manual'){
    await sql`UPDATE sc_renewal_orders SET status='cancelled' WHERE id=${order.id} AND status IN ('pending','review') AND paid_at IS NULL`;return privateJson({ok:true});
   }
   if(data.action==='check'&&order.provider!=='manual')return privateJson({status:await reconcileOrder(order)});
   return fail('Aksi tidak valid.',400);
  }
  if(data.action==='check'||data.action==='continue'||data.action==='cancel'){
   if(typeof data.id!=='string')return fail('Pesanan tidak valid.',400);
   const [record]=await sql`SELECT * FROM sc_renewal_orders WHERE id=${data.id} AND username=${username}`;if(!record)return fail('Pesanan tidak ditemukan.',404);
   const order=record as Order;
   if(data.action==='cancel'&&order.provider==='manual'&&order.status==='pending'){
    await sql`UPDATE sc_renewal_orders SET status='cancelled' WHERE id=${order.id} AND status='pending'`;return privateJson({status:'cancelled'});
   }
   if(data.action==='continue'&&order.status==='pending'&&order.provider!=='manual')return privateJson({url:await startCheckout(order)});
   if(data.action==='check')return privateJson({status:order.provider==='manual'?order.status:await reconcileOrder(order)});
   return fail('Aksi tidak tersedia.',400);
  }
  if(data.action!=='create')return fail('Aksi tidak valid.',400);
  const plan=getPlan(data.plan);if(!plan)return fail('Pilih paket yang valid.',400);
  if(state.expiresAt===null)return fail('Akun Anda saat ini tidak memiliki batas masa aktif. Tidak perlu membeli perpanjangan.',409);
  const provider=paymentConfig()?.provider||'manual',id='sc-'+randomUUID();
  const rows=await sql`INSERT INTO sc_renewal_orders(id,username,plan,amount,provider) SELECT ${id},${username},${plan.id},${plan.price},${provider} FROM sc_members WHERE username=${username} AND slot IS NOT NULL AND membership_expires_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sc_renewal_orders WHERE username=${username} AND status='review' AND paid_at IS NULL) ON CONFLICT DO NOTHING RETURNING *`;
  if(!rows.length)return fail('Masih ada pesanan terbuka atau akun tidak dapat diperpanjang. Periksa riwayat pesanan.',409);
  const order=rows[0] as Order;
  return privateJson({order,url:provider==='manual'?null:await startCheckout(order)});
 }catch(error){return fail(error instanceof Error && /^(Halaman pembayaran|Pembayaran online|Status pembayaran|Rincian pembayaran|Tautan pembayaran)/.test(error.message)?error.message:'Permintaan paket belum dapat diproses. Periksa riwayat pesanan.');}
}
