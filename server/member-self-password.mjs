import {createHash} from 'node:crypto';
import {makeAdminPasswordHash,verifyAdminPassword} from './admin-credentials.mjs';

export function passwordInput(data){
 const old=data?.oldPassword,next=data?.newPassword,confirm=data?.confirmPassword;
 if(typeof old!=='string'||!old.length||old.length>512)return {error:'Masukkan password lama.',field:'oldPassword'};
 if(typeof next!=='string'||next.length<10||next.length>128)return {error:'Password baru harus 10–128 karakter.',field:'newPassword'};
 if(next===old)return {error:'Password baru harus berbeda dari password lama.',field:'newPassword'};
 if(next!==confirm)return {error:'Konfirmasi password baru tidak cocok.',field:'confirmPassword'};
 return {old,next};
}

export async function changeMemberPassword(sql,username,token,input){
 if(!token||!/^[a-f0-9]{64}$/.test(token))return {status:401,error:'Sesi tidak valid. Silakan masuk kembali.'};
 const sessionHash=createHash('sha256').update(token).digest('hex');
 const [member]=await sql`SELECT m.password_hash FROM sc_members m
   JOIN sc_member_sessions s ON s.username=m.username
   WHERE m.username=${username} AND m.slot IS NOT NULL
   AND (m.membership_expires_at IS NULL OR m.membership_expires_at>now())
   AND s.id_hash=${sessionHash} AND s.device_hash IS NOT NULL
   AND s.revoked_reason IS NULL AND s.expires_at>now()`;
 if(!member)return {status:401,error:'Sesi tidak valid. Silakan masuk kembali.'};
 if(!await verifyAdminPassword(input.old,member.password_hash))return {status:400,error:'Password lama tidak sesuai.',field:'oldPassword'};
 const nextHash=await makeAdminPasswordHash(input.next);
 // A self-changed password is not recoverable through the admin password vault.
 // Compare-and-swap protects against an admin reset or a concurrent change.
 // Rotate credentials and revoke other sessions in one database statement.
 const [updated]=await sql`WITH changed AS (
   UPDATE sc_members m SET password_hash=${nextHash},password_vault=NULL
   WHERE m.username=${username} AND m.password_hash=${member.password_hash}
   AND m.slot IS NOT NULL AND (m.membership_expires_at IS NULL OR m.membership_expires_at>now())
   AND EXISTS (SELECT 1 FROM sc_member_sessions s WHERE s.username=m.username AND s.id_hash=${sessionHash}
      AND s.device_hash IS NOT NULL AND s.revoked_reason IS NULL AND s.expires_at>now())
   RETURNING m.username
 ), revoked AS (
   UPDATE sc_member_sessions s SET revoked_reason='password_changed',expires_at=LEAST(s.expires_at,now())
   FROM changed c WHERE s.username=c.username AND s.id_hash<>${sessionHash} AND s.revoked_reason IS NULL
   RETURNING s.id_hash
 ) SELECT username FROM changed`;
 return updated?{status:200,ok:true}:{status:409,error:'Password atau sesi telah berubah. Silakan masuk kembali dan coba lagi.'};
}
