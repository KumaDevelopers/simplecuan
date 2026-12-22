import type {NextRequest} from 'next/server';
import {adminConfig,allowAdminLogin,sameOrigin} from '../../../../server/admin-auth';
import {sessionState,memberCookieName} from '../../../../server/member-auth';
import {changeMemberPassword,passwordInput} from '../../../../server/member-self-password.mjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function POST(request:NextRequest){
 if(!sameOrigin(request))return reply({error:'Asal permintaan tidak valid.'},403);
 try{
  const state=await sessionState(request);
  if(state.reason||!state.user)return reply({error:'Sesi tidak valid. Silakan masuk kembali.'},401);
  if(state.user.role!=='member')return reply({error:'Hanya akun member yang dapat mengubah password di sini.'},403);
  let data:unknown;
  try{
   if(Number(request.headers.get('content-length'))>8192)throw Error();
   const raw=await request.text();
   if(raw.length>8192)throw Error();
   data=JSON.parse(raw);
  }catch{return reply({error:'Format permintaan tidak valid.'},400)}
  const input=passwordInput(data);
  if(input.error)return reply({error:input.error,field:input.field},400);
  const config=adminConfig();
  if(!config)return reply({error:'Layanan password belum tersedia.'},503);
  if(!await allowAdminLogin(request,config,'password-change:'+state.user.username))
   return reply({error:'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.'},429);
  const {status,...body}=await changeMemberPassword(config.sql,state.user.username,request.cookies.get(memberCookieName)?.value,input);
  return reply(body,status);
 }catch{return reply({error:'Password belum dapat diubah. Periksa koneksi lalu coba lagi.'},503)}
}
