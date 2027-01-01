import type { NextRequest } from 'next/server';
import { database, identity } from './member-auth';
import { fail } from './editorial';
import { sameOrigin } from './admin-auth';

export const SUPPORT_IMAGE_LIMIT = 2 * 1024 * 1024;
export const SUPPORT_TEXT_LIMIT = 3000;
export const supportId = (v: unknown): v is string => typeof v === 'string' && /^[1-9]\d{0,17}$/.test(v);
export const supportUser = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_.-]{3,32}$/.test(v);

export async function supportAccess(request: NextRequest, mutate = false) {
 if (mutate && !sameOrigin(request)) return fail('Asal permintaan tidak valid.',403);
 const user = await identity(request);
 if (!user) return fail('Masuk dengan akun aktif terlebih dahulu.',401);
 const sql = database();
 if (!sql) return fail('Layanan chat belum tersedia.');
 return {user,sql};
}

// A JPEG is the only accepted attachment format. Never return uploaded HTML/SVG.
export function supportImage(value: unknown): string | null {
 if (typeof value !== 'string' || value.length > Math.ceil(SUPPORT_IMAGE_LIMIT/3)*4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
 const bytes = Buffer.from(value,'base64');
 if (bytes.length < 4 || bytes.length > SUPPORT_IMAGE_LIMIT || bytes.toString('base64') !== value) return null;
 if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes[bytes.length-2] !== 0xff || bytes[bytes.length-1] !== 0xd9) return null;
 // Read segment headers up to the scan. Reject oversized or unrecognizable JPEGs.
 let dimensions=false, pos=2;
 while(pos<bytes.length-2){
  if(bytes[pos++]!==0xff)return null;
  while(pos<bytes.length && bytes[pos]===0xff)pos++;
  const marker=bytes[pos++];
  if(marker===0xd9 || pos+2>bytes.length)return null;
  const length=bytes.readUInt16BE(pos);
  if(length<2 || pos+length>bytes.length)return null;
  if(marker===0xda)return dimensions?value:null;
  if([0xc0,0xc1,0xc2].includes(marker)){
   if(length<8 || dimensions)return null;
   const height=bytes.readUInt16BE(pos+3),width=bytes.readUInt16BE(pos+5);
   if(!height||!width||height>1600||width>1600)return null;
   dimensions=true;
  }
  pos+=length;
 }
 return null;
}
