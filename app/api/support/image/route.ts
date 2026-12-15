import type { NextRequest } from 'next/server';
import { fail } from '../../../../server/editorial';
import { supportAccess, supportId } from '../../../../server/support';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 try{
  const auth=await supportAccess(request);if(auth instanceof Response)return auth;
  const {user,sql}=auth;
  const id=request.nextUrl.searchParams.get('id');if(!supportId(id))return fail('Gambar tidak ditemukan.',404);
  const [row]=await sql`SELECT encode(image,'base64') AS image FROM sc_support_messages WHERE id=${id}::bigint AND image IS NOT NULL AND (${user.role==='admin'} OR username=${user.username})`;
  if(!row?.image)return fail('Gambar tidak ditemukan.',404);
  const bytes=new Uint8Array(Buffer.from(String(row.image),'base64'));
  return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Content-Length':String(bytes.byteLength),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Disposition':'inline; filename="support.jpg"'}});
 }catch{return fail('Gambar belum tersedia.');}
}
