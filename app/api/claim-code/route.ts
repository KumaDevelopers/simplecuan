import type {NextRequest} from 'next/server';
import {adminConfig,allowAdminLogin,sameOrigin} from '../../../server/admin-auth';
import {sessionState} from '../../../server/member-auth';
import {makeAdminPasswordHash} from '../../../server/admin-credentials.mjs';
import {privateJson,readInput,fail,clean} from '../../../server/editorial';
import {digest} from '../../../server/orlena.mjs';
export async function POST(req:NextRequest){
 if(!sameOrigin(req))return fail('Permintaan tidak valid.',403);
 try{
  const cfg=adminConfig();
  if(!cfg)return fail('Layanan member belum tersedia.');
  const input=await readInput(req,2048);
  const code=clean(input?.code,64).toUpperCase();
  if(!/^SCID-(?:[A-F0-9]{6}-){3}[A-F0-9]{6}$/.test(code))return fail('Periksa kembali format kode SCID-.',400);
  const session=await sessionState(req);
  if(session.user?.role==='admin')return fail('Gunakan akun member.',403);
  const signup=!session.user;
  const user=session.user?.username??clean(input?.username,32).toLowerCase();
  if(!signup&&input?.account!==user)return fail('Akun berubah. Muat ulang halaman.',409);
  if(!/^[a-z0-9_.-]{3,32}$/.test(user)||user==='admin')return fail('Masuk kembali atau gunakan username baru 3–32 karakter.',400);
  if(!await allowAdminLogin(req,cfg,'claim:'+ (signup?'signup':user)))return fail('Terlalu banyak percobaan. Coba lagi dalam 10 menit.',429);
  let hash=null;
  if(signup){
   if(typeof input?.password!=='string'||input.password.length<10||input.password.length>128)return fail('Kata sandi harus 10–128 karakter.',400);
   hash=await makeAdminPasswordHash(input.password);
  }
  const [r]=await cfg.sql`SELECT sc_bot_claim(${digest(code)},${user},${hash}) AS result`;
  const errors:Record<string,string>={invalid:'Kode tidak valid atau sudah diklaim.',login:'Masuk kembali ke akun member.',permanent:'Akses sudah permanen. Kode belum digunakan.',exists:'Username sudah digunakan. Masuk atau pilih username lain.',full:'Slot akun baru penuh. Kode belum digunakan.'};
  if(errors[r.result])return fail(errors[r.result],409);
  return privateJson({signup,expiresAt:new Date(r.result).toISOString()});
 }catch{return fail('Klaim belum dapat dipastikan. Periksa masa aktif sebelum mencoba lagi.');}
}
