import {sealMemberPassword,openMemberPassword} from '../../../server/member-password-vault.mjs';
import {approveManual} from '../../../server/approve-manual';
import {NextRequest,NextResponse} from 'next/server';
import {randomBytes,randomUUID} from 'node:crypto';
import {database,sessionState} from '../../../server/member-auth';
import {sameOrigin} from '../../../server/admin-auth';
import {makeAdminPasswordHash} from '../../../server/admin-credentials.mjs';
import {fail,readInput,privateJson,adminAccess} from '../../../server/editorial';
import {dokuConfig,hashToken,startDoku,checkDoku,publicOrder,type DokuOrder} from '../../../server/doku';
import {getPlan} from '../../../lib/membership.mjs';
import {customerDetails,validInvoice,validRecovery} from '../../../lib/doku.mjs';
export const dynamic='force-dynamic';
export const maxDuration=30;
const secure=process.env.NODE_ENV==='production';
const cookieName=(id:string)=>(secure?'__Host-sc-order-':'sc-order-')+id;
const lastCookie=secure?'__Host-sc-last-order':'sc-last-order';
const withToken=(body:object,id:string,token:string)=>{const r=NextResponse.json(body,{headers:{'Cache-Control':'private, no-store'}});r.cookies.set(cookieName(id),token,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:90*86400});r.cookies.set(lastCookie,id,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:90*86400});return r;};
async function authorizedOrder(request:NextRequest,id:string){
 const sql=database();if(!sql)return null;
 const token=request.cookies.get(cookieName(id))?.value;
 if(validRecovery(token)){const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${id} AND token_hash=${hashToken(token)}`;if(row)return row as DokuOrder;}
 const state=await sessionState(request);if(state.user?.role!=='member')return null;
 const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${id} AND kind='renewal' AND owner_username=${state.user.username}`;return row?row as DokuOrder:null;
}
export async function GET(request:NextRequest){
 try{
 const sql=database();if(!sql)return fail('Database belum tersedia.');
 if(request.nextUrl.searchParams.get('admin')==='1'){
  const admin=await adminAccess(request,false);if(admin instanceof Response)return admin;
  return privateJson({orders:await sql`SELECT id,plan,amount,mode,kind,owner_username,customer_name,customer_email,customer_phone,status,created_at,paid_at,requested_username,(requested_hash IS NOT NULL) AS signup_prepared,(requested_vault IS NOT NULL) AS password_available FROM sc_doku_orders ORDER BY created_at DESC LIMIT 100`});
 }
 const id=request.nextUrl.searchParams.get('order');
 if(!validInvoice(id)){
  const state=await sessionState(request);const orders=state.user?.role==='member'?await sql`SELECT id,plan,amount,kind,status,created_at,paid_at FROM sc_doku_orders WHERE owner_username=${state.user.username} ORDER BY created_at DESC LIMIT 30`:[];
  const last=request.cookies.get(lastCookie)?.value;const recent=validInvoice(last)?await authorizedOrder(request,last):null;
  return privateJson({online:!!dokuConfig(),orders,lastOrder:recent?publicOrder(recent):null});
 }
 const order=await authorizedOrder(request,id);if(!order)return fail('Masukkan kode pemulihan pesanan untuk melanjutkan.',404);
 const token=request.cookies.get(cookieName(id))?.value;
 return privateJson({online:!!dokuConfig(),order:publicOrder(order),recovery:validRecovery(token)&&hashToken(token)===order.token_hash&&['reserved','pending','paid'].includes(order.status)?id+'.'+token:undefined});
 }catch{return fail('Pesanan belum bisa diperiksa.');}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return fail('Asal permintaan tidak valid.',403);
 try{
 const sql=database(),config=dokuConfig(),data=await readInput(request,8192);
 if(!sql||!data)return fail('Permintaan tidak valid.',400);
 if(data.action==='recover'){
  if(!validInvoice(data.id)||!validRecovery(data.token))return fail('Kode pemulihan tidak valid.',400);
  const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${data.id} AND token_hash=${hashToken(data.token)}`;
  if(!row)return fail('Pesanan tidak ditemukan.',404);
  return withToken({order:publicOrder(row as DokuOrder)},data.id,data.token);
 }
 const reserveMode=config?.mode??'manual';
 if(data.action==='create'){
  const plan=getPlan(data.plan),customer=customerDetails(data);if(!plan||!customer)return fail('Lengkapi nama, nomor WhatsApp, dan email yang valid.',400);
  const state=await sessionState(request);if(state.user?.role==='admin')return fail('Gunakan sesi pengunjung atau akun member.',403);
  const owner=state.user?.role==='member'?state.user.username:null;
  if(owner&&state.expiresAt===null)return fail('Akses akun sudah tanpa batas waktu.',409);
  const last=request.cookies.get(lastCookie)?.value;
  if(validInvoice(last)){const previous=await authorizedOrder(request,last);if(previous&&(previous.mode===reserveMode||previous.mode==='manual')&&previous.kind===(owner?'renewal':'signup')&&(!owner||previous.owner_username===owner)&&['reserved','pending','paid','review'].includes(previous.status)){
   const token=request.cookies.get(cookieName(last))?.value;
   // Reuse an open checkout in the same browser, but only if its reservation has not expired.
   if(previous.status!=='reserved'||Date.parse(previous.created_at)>Date.now()-600000)return privateJson({order:publicOrder(previous),recovery:validRecovery(token)&&hashToken(token)===previous.token_hash?last+'.'+token:undefined});
  }}
  // Persist rate limiting across serverless instances; no raw IP is stored.
  const ip=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||request.headers.get('x-real-ip')||'unknown';
  const key=hashToken(owner?'member:'+owner:'visitor:'+ip);
  const [rate]=await sql`INSERT INTO sc_doku_rate(rate_key,hour_bucket,used) VALUES(${key},date_trunc('hour',now()),1) ON CONFLICT(rate_key,hour_bucket) DO UPDATE SET used=sc_doku_rate.used+1 WHERE sc_doku_rate.used<4 RETURNING used`;
  if(!rate)return fail('Terlalu banyak pesanan. Coba kembali satu jam lagi.',429);
  await sql`DELETE FROM sc_doku_rate WHERE hour_bucket<now()-interval '2 days'`;
  const id='SC'+randomBytes(13).toString('hex'),token=randomBytes(32).toString('hex'),requestId=randomUUID();
  const [result]=await sql`SELECT sc_doku_reserve(${id},${hashToken(token)},${plan.id},${plan.price},${reserveMode},${owner},${customer.name},${customer.email},${customer.phone},${requestId}) AS status`;
  if(result?.status!=='ok')return fail(result?.status==='full'?'Slot member sedang penuh. Belum ada pembayaran yang dibuat.':result?.status==='old_order'?'Selesaikan pesanan perpanjangan sebelumnya terlebih dahulu.':'Akun atau pesanan tidak tersedia. Periksa pesanan sebelumnya.',409);
  const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${id}`;
  return withToken({order:publicOrder(row as DokuOrder),recovery:id+'.'+token},id,token);
 }
 if(!validInvoice(data.id))return fail('Nomor pesanan tidak valid.',400);
 if(data.action==='admin_manual'||data.action==='admin_check'||data.action==='admin_close_unpaid'||data.action==='admin_reveal_signup'||data.action==='admin_prepare_signup'){
  const admin=await adminAccess(request);if(admin instanceof Response)return admin;
  const [row]=await sql`SELECT * FROM sc_doku_orders WHERE id=${data.id}`;
  if(!row)return fail('Pesanan tidak ditemukan.',404);
  if(data.action==='admin_prepare_signup'){
   if(row.mode!=='manual'||row.kind!=='signup'||row.status!=='pending')return fail('Pesanan tidak menunggu pendaftaran.',409);
   const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';
   const password=data.password;
   if(!/^[a-z0-9_.-]{3,32}$/.test(username)||username==='admin'||typeof password!=='string'||password.length<10||password.length>128)return fail('Username atau kata sandi tidak valid.',400);
   const hash=await makeAdminPasswordHash(password),vault=sealMemberPassword(username,password);
   const [result]=await sql`SELECT sc_manual_prepare_signup(${row.id},${row.token_hash},${username},${hash},${vault}) AS status`;
   if(result?.status!=='ok')return fail('Username sudah dipakai atau pesanan berubah.',409);
   return privateJson({ok:true});
  }
  if(data.action==='admin_reveal_signup'){
   if(row.mode!=='manual'||row.kind!=='signup'||row.status!=='pending')return fail('Data pendaftaran tidak tersedia.',404);
   const password=openMemberPassword(row.requested_username,row.requested_vault);
   if(password===null)return fail('Password belum tersedia untuk ditampilkan.',404);
   await sql`INSERT INTO sc_member_admin_audit(username,action) VALUES(${row.requested_username},'reveal_pending')`;
   return privateJson({password});
  }
  if(data.action==='admin_manual'){
   if(data.confirmed!==true||row.mode!=='manual'||(!['pending','completed'].includes(row.status)))return fail('Pesanan tidak menunggu verifikasi QRIS.',409);
   const result=await approveManual(row as DokuOrder);
   if(result==='missing_credentials')return fail('Username dan password belum tersimpan. Minta pendaftar menekan Konfirmasi ke Admin atau isi data dari pesan WhatsApp.',409);
   if(result==='unavailable')return fail('Username atau slot sudah dipakai. Periksa data pendaftaran sebelum verifikasi.',409);
   if(result!=='completed')return fail('Periksa status pembayaran dan slot akun.',409);
   return privateJson({ok:true});
  }
  if(data.action==='admin_close_unpaid'){
   // Manual release only after independent confirmation of non-payment in DOKU dashboard. A late success goes to review.
   if(data.confirmed!==true)return fail('Konfirmasi pemeriksaan di dashboard DOKU.',400);
   await sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL,requested_username=NULL,requested_hash=NULL,requested_vault=NULL WHERE id=${data.id} AND status IN ('reserved','pending') AND mode=${row.mode} AND status=${row.status} AND paid_at IS NULL`;
  }else if(config&&row.mode===config.mode)await checkDoku(row as DokuOrder,config);else return fail('Metode tidak tersedia.',409);return privateJson({ok:true});
 }
 const order=await authorizedOrder(request,data.id);if(!order||(order.mode!=='manual'&&order.mode!==config?.mode&&order.status!=='reserved'))return fail('Pesanan tidak tersedia.',404);
 if(data.action==='prepare_signup'){
  const token=request.cookies.get(cookieName(order.id))?.value;
  if(!validRecovery(token)||order.mode!=='manual'||order.kind!=='signup'||order.status!=='pending')return fail('Pesanan tidak menunggu pendaftaran.',409);
  const username=typeof data.username==='string'?data.username.trim().toLowerCase():'',password=data.password;
  if(!/^[a-z0-9_.-]{3,32}$/.test(username)||username==='admin'||typeof password!=='string'||password.length<10||password.length>128||password!==data.confirm)return fail('Username atau konfirmasi kata sandi tidak valid.',400);
  const hash=await makeAdminPasswordHash(password),vault=sealMemberPassword(username,password);
  const [result]=await sql`SELECT sc_manual_prepare_signup(${order.id},${hashToken(token)},${username},${hash},${vault}) AS status`;
  if(result?.status!=='ok')return fail('Username sudah dipakai atau pesanan berubah. Periksa kembali.',409);
  return privateJson({ok:true,username});
 }
 if(data.action==='manual'||data.action==='reported'){
  const reported=data.action==='reported';
  const [updated]=await sql`UPDATE sc_doku_orders SET mode='manual',
   status=CASE WHEN ${reported} THEN 'pending' ELSE 'reserved' END,
   initiated_at=CASE WHEN ${reported} THEN now() ELSE NULL END
   WHERE id=${order.id} AND status='reserved' AND initiated_at IS NULL AND paid_at IS NULL
   AND (NOT ${reported} OR mode='manual') AND created_at>=now()-interval '10 minutes' RETURNING *`;
  if(!updated)return fail('Reservasi berubah atau sudah habis. Cek pesanan. Jika sudah transfer, hubungi admin dan jangan bayar lagi.',409);
  return privateJson({order:publicOrder(updated as DokuOrder)});
 }
 if(data.action==='pay'){
  if(!config||order.mode!==config.mode)return fail('DOKU tidak tersedia untuk pesanan ini.',409);
  return privateJson({url:await startDoku(order,config)});
 }
 if(data.action==='cancel'&&order.status==='reserved'){
  await sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL WHERE id=${order.id} AND status='reserved' AND mode=${order.mode} AND initiated_at IS NULL`;
 }else if(data.action==='check'){
  await sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL WHERE id=${order.id} AND status='reserved' AND initiated_at IS NULL AND created_at<now()-interval '10 minutes'`;
  if(config&&order.mode===config.mode)await checkDoku(order,config);
 }else if(data.action==='claim'){
  const token=request.cookies.get(cookieName(order.id))?.value;
  if(!validRecovery(token)||order.kind!=='signup'||order.status!=='paid'||!order.paid_at)return fail('Pembayaran belum terverifikasi atau akun sudah dibuat.',409);
  const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';
  const password=data.password;
  if(!/^[a-z0-9_.-]{3,32}$/.test(username)||username==='admin'||typeof password!=='string'||password.length<10||password.length>128)return fail('Username 3–32 karakter (huruf, angka, titik, garis bawah atau tanda hubung), kata sandi 10–128 karakter.',400);
  const hash=await makeAdminPasswordHash(password);
  const [row]=await sql`SELECT sc_claim_with_vault(${order.id},${hashToken(token)},${order.mode},${username},${hash},${sealMemberPassword(username,password)}) AS status`;
  if(row?.status!=='ok')return fail('Username sudah dipakai atau pesanan telah digunakan. Coba username lain.',409);
 }else return fail('Aksi tidak tersedia.',400);
 const [updated]=await sql`SELECT * FROM sc_doku_orders WHERE id=${order.id}`;return privateJson({order:publicOrder(updated as DokuOrder)});
 }catch(error){const message=error instanceof Error?error.message:'';return fail(/^(DOKU belum|Tautan DOKU|Status DOKU|Pesanan sudah|Pembayaran tidak)/.test(message)?message:'Permintaan belum dapat diproses. Periksa pesanan sebelum mencoba membayar lagi.');}
}
