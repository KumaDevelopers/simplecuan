import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {sealMemberPassword,openMemberPassword} from '../server/member-password-vault.mjs';
import {makeAdminPasswordHash,verifyAdminPassword} from '../server/admin-credentials.mjs';
const read=p=>readFileSync(p,'utf8');
function compile(path,mocks={}){
 const code=ts.transpileModule(read(path),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const require=createRequire(new URL('../'+path,import.meta.url)),exports={};
 new Function('exports','require',code)(exports,name=>mocks[name]??require(name));
 return exports;
}
test('vault uses authenticated encryption tied to username and never replaces login hash',async()=>{
 const before=process.env.SC_MEMBER_PASSWORD_KEY;
 try{
  delete process.env.SC_MEMBER_PASSWORD_KEY;
  assert.equal(sealMemberPassword('demo','TestPass2026!'),null);
  process.env.SC_MEMBER_PASSWORD_KEY='ab'.repeat(32);
  const a=sealMemberPassword('demo','TestPass2026!'),b=sealMemberPassword('demo','TestPass2026!');
  assert.notEqual(a,b);assert.doesNotMatch(a,/TestPass/);
  assert.equal(openMemberPassword('demo',a),'TestPass2026!');
  assert.equal(openMemberPassword('other',a),null);
  assert.equal(openMemberPassword('demo',a.slice(0,-1)+(a.endsWith('0')?'1':'0')),null);
  const hash=await makeAdminPasswordHash('TestPass2026!');
  assert.equal(await verifyAdminPassword('TestPass2026!',hash),true);
 }finally{if(before===undefined)delete process.env.SC_MEMBER_PASSWORD_KEY;else process.env.SC_MEMBER_PASSWORD_KEY=before}
});
const id='SC'+'a'.repeat(26),token='b'.repeat(64);
const order={id,token_hash:'hash',mode:'manual',kind:'signup',status:'pending',paid_at:null};
test('signup only prepares credentials with a valid recovery token, and admin approval is separate',async()=>{
 let prepared=0,approved=0,hash;
 const sql=async function(parts,...args){
  const q=parts.join('?');
  if(q.includes('SELECT * FROM sc_doku_orders'))return [order];
  if(q.includes('sc_manual_prepare_signup')){prepared++;hash=args[3];assert.equal(args[2],'member1');return [{status:'ok'}]}
  throw Error('Unexpected query '+q);
 };
 const {POST}=compile('app/api/checkout/route.ts',{
  '../../../server/member-auth':{database:()=>sql,sessionState:async()=>({})},
  '../../../server/admin-auth':{sameOrigin:()=>true},
  '../../../server/approve-manual':{approveManual:async()=>{approved++;return 'completed'}},
  '../../../server/doku':{dokuConfig:()=>null,hashToken:()=> 'hash',publicOrder:o=>o},
  '../../../server/editorial':{readInput:req=>req.data,privateJson:x=>x,adminAccess:req=>req.admin?{}:new Response(null,{status:403}),fail:(m,s)=>new Response(m,{status:s??503})}
 });
 const req=(data,admin=false,t=token)=>({data:{id,...data},admin,cookies:{get:()=>({value:t})}});
 assert.equal((await POST(req({action:'prepare_signup',username:'member1',password:'LongPass123',confirm:'wrong'}))).status,400);
 assert.equal((await POST(req({action:'prepare_signup',username:'member1',password:'LongPass123',confirm:'LongPass123'},false,''))).status,404);
 const r=await POST(req({action:'prepare_signup',username:'member1',password:'LongPass123',confirm:'LongPass123'}));
 assert.equal(r.ok,true);assert.equal(prepared,1);assert.equal(approved,0);
 assert.equal(await verifyAdminPassword('LongPass123',hash),true);
 assert.equal((await POST(req({action:'admin_manual',confirmed:true}))).status,403);
 assert.equal((await POST(req({action:'admin_manual',confirmed:false},true))).status,409);
 assert.equal((await POST(req({action:'admin_manual',confirmed:true},true))).ok,true);assert.equal(approved,1);
});
test('migration keeps signup and payment atomic, requires credentials, and clears order secrets',()=>{
 const sql=read('db/auto-activation.sql');
 assert.match(sql,/LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE/);
 assert.match(sql,/FOR UPDATE/);
 assert.match(sql,/missing_credentials/);
 assert.match(sql,/IF o.status='completed'.*RETURN 'completed'/);
 assert.match(sql,/INSERT INTO sc_members[\s\S]+ON CONFLICT DO NOTHING;\s*IF NOT FOUND THEN RETURN 'unavailable'/);
 assert.match(sql,/status='completed',paid_at=v_paid,completed_at=v_paid,reserved_slot=NULL,\s*requested_username=NULL,requested_hash=NULL,requested_vault=NULL/);
 assert.match(sql,/IF o.kind='renewal' THEN RETURN sc_doku_paid/);
});
test('member reveal and email change require admin and do not expose secrets on member list',async()=>{
 const before=process.env.SC_MEMBER_PASSWORD_KEY;process.env.SC_MEMBER_PASSWORD_KEY='cd'.repeat(32);
 try{
  const payload=sealMemberPassword('member1','NewPassword123'),queries=[];
  const sql=async(parts,...args)=>{
   const query=parts.join('?');queries.push([query,args]);
   if(query.includes('SELECT password_vault'))return [{password_vault:payload}];
   if(query.includes('change_email'))return [{username:'member1'}];
   if(query.includes('INSERT INTO sc_member_admin_audit'))return [];
   if(query.includes('SELECT m.username'))return [{username:'member1',password_available:true}];
   throw Error('Unexpected SQL '+query);
  };
  const {POST,GET}=compile('app/api/members/route.ts',{
   '../../../server/editorial':{adminAccess:req=>req.admin?{sql}:new Response(null,{status:403}),clean:(v,n)=>typeof v==='string'&&v.length<=n?v.trim():'',readInput:req=>req.data,privateJson:x=>x,fail:(m,s)=>new Response(m,{status:s??503})}
  });
  const req=(action,rest={},admin=true)=>({admin,data:{action,username:'member1',...rest}});
  assert.equal((await POST(req('reveal_password',{},false))).status,403);assert.equal(queries.length,0);
  assert.deepEqual(await GET({admin:true}),[{username:'member1',password_available:true}]);
  assert.deepEqual(await POST(req('reveal_password')),{password:'NewPassword123'});
  assert.equal((await POST(req('set_email',{email:'bad@@example.com'}))).status,400);
  assert.deepEqual(await POST(req('set_email',{email:'Member@Example.com'})),{ok:true});
  assert.ok(queries.some(([q,a])=>q.includes('change_email')&&a.includes('member@example.com')));
 }finally{if(before===undefined)delete process.env.SC_MEMBER_PASSWORD_KEY;else process.env.SC_MEMBER_PASSWORD_KEY=before}
});
test('admin password change updates hash and encrypted copy, revokes old sessions',async()=>{
 const old=process.env.SC_MEMBER_PASSWORD_KEY;process.env.SC_MEMBER_PASSWORD_KEY='ef'.repeat(32);
 try{
  const queries=[];
  const sql=(parts,...args)=>{queries.push([parts.join('?'),args]);return {query:parts.join('?')}};
  sql.transaction=async()=>[[{username:'member1'}],[]];
  const {POST}=compile('app/api/members/route.ts',{
   '../../../server/editorial':{adminAccess:()=>({sql}),clean:(v,n)=>typeof v==='string'&&v.length<=n?v.trim():'',readInput:req=>req.data,privateJson:x=>x,fail:(m,s)=>new Response(m,{status:s??503})}
  });
  assert.deepEqual(await POST({data:{action:'reset',username:'member1',password:'Changed123!'}}),{ok:true});
  const [q,params]=queries[0];assert.match(q,/password_hash=\?,password_vault=\?/);
  assert.equal(await verifyAdminPassword('Changed123!',params[0]),true);
  assert.equal(openMemberPassword('member1',params[1]),'Changed123!');
  assert.match(queries[1][0],/revoked_reason='password_changed'/);
 }finally{if(old===undefined)delete process.env.SC_MEMBER_PASSWORD_KEY;else process.env.SC_MEMBER_PASSWORD_KEY=old}
});
