import test from 'node:test';
import assert from 'node:assert/strict';
import {passwordInput,changeMemberPassword} from '../server/member-self-password.mjs';
import {makeAdminPasswordHash,verifyAdminPassword} from '../server/admin-credentials.mjs';

test('password fields validate server-side, including confirmation and whitespace',()=>{
 const oldPassword='old password',newPassword=' new password ';
 const data={oldPassword,newPassword,confirmPassword:newPassword};
 assert.deepEqual(passwordInput(data),{old:oldPassword,next:newPassword});
 assert.equal(passwordInput({...data,confirmPassword:'other'}).field,'confirmPassword');
 assert.equal(passwordInput({...data,newPassword:'short'}).field,'newPassword');
 assert.equal(passwordInput({...data,newPassword:oldPassword,confirmPassword:oldPassword}).field,'newPassword');
 assert.equal(passwordInput({...data,oldPassword:''}).field,'oldPassword');
 assert.equal(passwordInput(null).field,'oldPassword');
});
test('old credential checked before update; only scrypt hash goes to storage',async()=>{
 const old='original-123',next='replacement-456',token='a'.repeat(64);
 let current=await makeAdminPasswordHash(old),writes=0;
 const sql=async(parts,...params)=>{
  if(parts[0].includes('SELECT m.password_hash'))return [{password_hash:current}];
  assert.match(parts.join('?'),/password_vault=NULL/);
  assert.match(parts.join('?'),/password_hash=\?/);
  assert.match(parts.join('?'),/revoked_reason='password_changed'/);
  assert.ok(!params.includes(old)&&!params.includes(next));
  const [hash,user,expected]=params;
  assert.equal(user,'member');
  if(expected!==current)return [];
  current=hash;writes++;return [{username:user}];
 };
 assert.equal((await changeMemberPassword(sql,'member','bad',{old,next})).status,401);
 assert.equal((await changeMemberPassword(sql,'member',token,{old:'wrong',next})).field,'oldPassword');
 assert.equal(writes,0);
 assert.equal((await changeMemberPassword(sql,'member',token,{old,next})).status,200);
 assert.equal(writes,1);
 assert.ok(await verifyAdminPassword(next,current));
 assert.ok(!await verifyAdminPassword(old,current));
 assert.equal((await changeMemberPassword(sql,'member',token,{old,next})).status,400);
 assert.equal(writes,1);
});
test('expired session and concurrent reset cannot overwrite credentials',async()=>{
 const token='a'.repeat(64),old='original-123',next='replacement-456';
 assert.equal((await changeMemberPassword(async()=>[],'member',token,{old,next})).status,401);
 const hash=await makeAdminPasswordHash(old);
 const sql=async parts=>parts[0].includes('SELECT m.password_hash')?[{password_hash:hash}]:[];
 assert.equal((await changeMemberPassword(sql,'member',token,{old,next})).status,409);
});
