import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import ts from 'typescript';
import {goldRoomIssue} from '../lib/golden-zone.mjs';
const read=p=>readFileSync(p,'utf8');
function compile(path,mocks={}){
 const source=ts.transpileModule(read(path),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const load=createRequire(new URL('../'+path,import.meta.url)),exports={};
 new Function('exports','require',source)(exports,name=>mocks[name]??load(name));
 return exports;
}
for(const d of [1,-1])test('Gold checks target room after offset '+d,()=>{
 const s={side:d===1?'buy':'sell',market:'XAUUSD',entry:3700-d*6,tp:3700+d,limitOffset:{pips:30}};
 assert.ok(goldRoomIssue(s,3700));assert.equal(goldRoomIssue({...s,tp:3700+d*2},3700),null);
 assert.equal(goldRoomIssue({...s,reverseAtActivation:true},3700),null);
 assert.equal(goldRoomIssue({...s,market:'BTCUSDT'},3700),null);
});
test('manual QR, invoice amount, private recovery omitted, expired transfer not payable',()=>{
 const Qris=compile('components/sc-qris.tsx').default;
 const order={id:'SC'+'a'.repeat(26),customer:'A & B',amount:250000,plan:'year',kind:'renewal',created_at:new Date().toISOString(),recovery:'never-share'};
 const render=status=>renderToStaticMarkup(createElement(Qris,{order:{...order,status}}));
 assert.match(render('reserved'),/Rp250.000/);
 assert.match(render('reserved'),/qris-funkarevon.png/);
 const pending=render('pending');
 const url=new URL(pending.match(/href="([^"]+)"/)[1]);
 assert.equal(url.origin+url.pathname,'https://wa.me/6281221922139');
 for(const part of [order.id,'A & B','Perpanjangan','Rp250.000','1 Tahun'])assert.ok(url.searchParams.get('text').includes(part));
 assert.doesNotMatch(pending,/never-share|Sudah Dibayar/);
 assert.doesNotMatch(render('expired'),/<img|Sudah Dibayar/);
});
test('reporting a transfer cannot approve payment, including when DOKU is disabled',async()=>{
 const id='SC'+'a'.repeat(26);let approved=0;
 const sql=async ([q])=>{
  if(q.startsWith('SELECT * FROM'))return [{id,mode:'manual',status:'reserved'}];
  assert.match(q,/UPDATE sc_doku_orders SET mode='manual'/);
  return [{id,status:'pending',mode:'manual'}];
 };
 const {POST}=compile('app/api/checkout/route.ts',{
  '../../../server/admin-auth':{sameOrigin:()=>true},
  '../../../server/member-auth':{database:()=>sql},
  '../../../server/approve-manual':{approveManual:()=>{approved++}},
  '../../../server/doku':{dokuConfig:()=>null,hashToken:()=>'',publicOrder:o=>o},
  '../../../server/editorial':{readInput:req=>req.data,privateJson:x=>x,adminAccess:()=>new Response(null,{status:403})}
 });
 const call=action=>POST({data:{action,id,confirmed:true},cookies:{get:()=>({value:'a'.repeat(64)})}});
 assert.equal((await call('reported')).order.status,'pending');
 assert.equal((await call('admin_manual')).status,403);
 assert.equal(approved,0);
});
test('purchase clock starts on verified payment, permanent access has no countdown',()=>{
 assert.match(read('db/manual-468.sql'),/o.paid_at\+make_interval/);
 const Remaining=compile('components/sc-remaining.tsx').default;
 assert.match(renderToStaticMarkup(createElement(Remaining,{expires:null})),/Selamanya/);
});
test('manual signup requires valid username and matching passwords before WhatsApp',()=>{
 const Qris=compile('components/sc-qris.tsx').default;
 const order={id:'SC'+'a'.repeat(26),customer:'Test',amount:100000,plan:'quarter',kind:'signup',status:'pending',recovery:'PRIVATE_TOKEN'};
 const render=draft=>renderToStaticMarkup(createElement(Qris,{order,draft}));
 const good={username:'ardra_1',password:'PRIVATE_PASS',confirm:'PRIVATE_PASS'};
 assert.match(render(null),/Username dan password wajib diisi/);
 assert.equal(render(null).match(/required=""/g).length,3);
 assert.match(render(null),/screenshot/);
 for(const draft of [null,{...good,username:''},{...good,username:'admin'},{...good,confirm:'x'},{...good,password:'',confirm:''},{...good,password:'short',confirm:'short'}]){
  assert.doesNotMatch(render(draft),/wa.me/);
 }
 const url=new URL(render(good).match(/href="([^"]+)"/)[1]);
 assert.equal(url.origin+url.pathname,'https://wa.me/6281221922139');
 assert.match(url.searchParams.get('text'),/Username yang diminta: ardra_1/);
 assert.doesNotMatch(url.href,/PRIVATE_|password/);
});
test('manual payment uses the same solid style as DOKU with its own QR icon',()=>{
 const checkout=read('components/sc-checkout.tsx');
 assert.match(checkout,/<button className="solid"[^<]+<QrCode [^>]+\/> Bayar Manual/);
 assert.match(checkout,/name="password" defaultValue=\{credentials\?\.password/);
});
