import type { NextRequest } from 'next/server';
import { fail, privateJson, readInput } from '../../../server/editorial';
import { supportAccess, supportId, supportUser, supportImage, SUPPORT_TEXT_LIMIT } from '../../../server/support';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const PAGE=30;

export async function GET(request:NextRequest){
 try {
  const auth=await supportAccess(request); if(auth instanceof Response)return auth;
  const {user,sql}=auth;
  const params=request.nextUrl.searchParams;
  if(user.role==='admin' && !params.has('username')){
   const threads=await sql`SELECT m.username, last_message.preview, last_message.sender, last_message.created_at, last_message.has_image,
     (SELECT count(*)::int FROM sc_support_messages s WHERE s.username=m.username AND s.sender='member' AND s.read_at IS NULL) AS unread
     FROM sc_members m JOIN LATERAL (SELECT left(body,150) AS preview,sender,created_at,image IS NOT NULL AS has_image FROM sc_support_messages WHERE username=m.username ORDER BY id DESC LIMIT 1) last_message ON true
     ORDER BY last_message.created_at DESC LIMIT 100`;
   return privateJson({threads});
  }
  // Never accept another username from a member.
  const username=user.role==='admin'?params.get('username'):user.username;
  if(!supportUser(username))return fail('Akun tidak valid.',400);
  const before=params.get('before'); const after=params.get('after');
  if((before!==null&&!supportId(before))||(after!==null&&!supportId(after))||(before&&after))return fail('Posisi pesan tidak valid.',400);
  const rows=after ? await sql`SELECT id::text AS id,sender,body,image IS NOT NULL AS has_image,created_at FROM sc_support_messages WHERE username=${username} AND id>${after}::bigint ORDER BY sc_support_messages.id ASC LIMIT ${PAGE+1}`
   : await sql`SELECT id::text AS id,sender,body,image IS NOT NULL AS has_image,created_at FROM sc_support_messages WHERE username=${username} AND (${before}::bigint IS NULL OR id<${before}::bigint) ORDER BY sc_support_messages.id DESC LIMIT ${PAGE+1}`;
  const items=rows.slice(0,PAGE);
  return privateJson({messages:after?items:items.reverse(),more:rows.length>PAGE});
 }catch(error){console.error('Support read failed',error instanceof Error?error.name:'Unknown');return fail('Chat belum bisa dimuat. Pastikan migrasi support sudah dijalankan.');}
}

export async function POST(request:NextRequest){
 try {
  const auth=await supportAccess(request,true); if(auth instanceof Response)return auth;
  const {user,sql}=auth;
  const data=await readInput(request, 2_830_000); if(!data)return fail('Pesan terlalu besar atau tidak valid.',400);
  const username=user.role==='admin'?data.username:user.username;
  if(!supportUser(username))return fail('Akun tidak valid.',400);
  if(data.action==='read'){
   if(!supportId(data.id))return fail('Pesan tidak valid.',400);
   await sql`UPDATE sc_support_messages SET read_at=now() WHERE username=${username} AND sender<>${user.role} AND id<=${data.id}::bigint AND read_at IS NULL`;
   return privateJson({ok:true});
  }
  if(data.action!=='send')return fail('Aksi tidak valid.',400);
  if(typeof data.body!=='string'||data.body.length>SUPPORT_TEXT_LIMIT)return fail('Maksimal 3000 karakter per pesan.',400);
  const body=data.body.trim();
  const image=data.image==null?null:supportImage(data.image);
  if(data.image!=null&&!image)return fail('Gambar harus JPEG dan maksimal 2 MB.',400);
  if(!body&&!image)return fail('Tulis pesan atau pilih gambar.',400);
  // Lock the account row so parallel requests cannot bypass per-thread sending quotas.
  const [accounts,inserted]=await sql.transaction([
   sql`SELECT username FROM sc_members WHERE username=${username} FOR UPDATE`,
   sql`INSERT INTO sc_support_messages(username,sender,body,image)
    SELECT username,${user.role},${body},decode(${image},'base64') FROM sc_members WHERE username=${username}
    AND (SELECT count(*) FROM sc_support_messages WHERE username=${username} AND sender=${user.role} AND created_at>now()-interval '1 minute')<12
    AND (SELECT count(*) FROM sc_support_messages WHERE username=${username} AND sender=${user.role} AND created_at>now()-interval '24 hours')<200
    RETURNING id::text AS id,sender,body,image IS NOT NULL AS has_image,created_at`
  ]);
  if(!accounts.length)return fail('Akun tidak ditemukan.',404);
  if(!inserted.length)return fail('Batas pengiriman tercapai. Coba lagi nanti.',429);
  return privateJson({message:inserted[0]},201);
 }catch(error){console.error('Support send failed',error instanceof Error?error.name:'Unknown');return fail('Pesan belum dapat disimpan. Pastikan migrasi support sudah dijalankan.');}
}
