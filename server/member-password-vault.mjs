import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
function key(){
 const raw=process.env.SC_MEMBER_PASSWORD_KEY?.trim();
 return /^[a-f0-9]{64}$/i.test(raw??'')?Buffer.from(raw,'hex'):null;
}
// Optional recoverable copy for explicitly disclosed admin access.
// Authentication continues to use scrypt hashes, never this copy.
export function sealMemberPassword(username,password){
 const secret=key();
 if(!secret)return null;
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv);
 cipher.setAAD(Buffer.from('simplecuan-member:v1:'+username));
 const encrypted=Buffer.concat([cipher.update(password,'utf8'),cipher.final()]);
 return ['v1',iv.toString('hex'),cipher.getAuthTag().toString('hex'),encrypted.toString('hex')].join(':');
}
export function openMemberPassword(username,value){
 const secret=key();
 if(!secret||typeof value!=='string')return null;
 const [version,iv,tag,data]=value.split(':');
 if(version!=='v1'||!iv||!tag||!data)return null;
 try{
  const decipher=createDecipheriv('aes-256-gcm',secret,Buffer.from(iv,'hex'));
  decipher.setAAD(Buffer.from('simplecuan-member:v1:'+username));
  decipher.setAuthTag(Buffer.from(tag,'hex'));
  return Buffer.concat([decipher.update(Buffer.from(data,'hex')),decipher.final()]).toString('utf8');
 }catch{return null}
}
