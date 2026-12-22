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
test('manual signup persists valid username and matching passwords before WhatsApp',async()=>{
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
 assert.doesNotMatch(render(good),/href="https:\/\/wa.me/);
 assert.match(render(good),/Username dan password akan disertakan/);
 const Interactive=compile('components/sc-qris.tsx',{react:{useState:f=>[typeof f==='function'?f():f,()=>{}],useEffect:()=>{}}}).default;
 const findButton=node=>{
  if(!node||typeof node!=='object')return null;
  if(node.type==='button'&&node.props.children==='Konfirmasi ke Admin')return node;
  return (Array.isArray(node.props?.children)?node.props.children:[node.props?.children]).map(findButton).find(Boolean);
 };
 const calls=[],prepared=[],prior=globalThis.window;
 const tab={opener:{},location:{replace:url=>calls.push(['navigate',url])},close:()=>calls.push(['close'])};
 globalThis.window={open:(...args)=>{calls.push(['open',...args]);return tab}};
 const onPrepare=async fields=>{prepared.push(fields);return true};
 try{
  const password='P@ss&+ $& 123'; const valid={username:'ARDRA_1',password,confirm:password};
  for(const draft of [null,{...valid,confirm:'x'},{...valid,username:'admin'}]){
   const button=findButton(Interactive({order,draft,onPrepare}));
   assert.ok(button.props.disabled);button.props.onClick();
  }
  assert.equal(calls.length,0);
  const button=findButton(Interactive({order,draft:valid,onPrepare}));
  assert.equal(button.props.disabled,false);button.props.onClick();
  await Promise.resolve();await Promise.resolve();
  assert.equal(calls.length,2);assert.deepEqual(prepared,[valid]);
  const url=new URL(calls[1][1]);
  assert.equal(url.origin+url.pathname,'https://wa.me/6281221922139');
  const message=url.searchParams.get('text');
  assert.ok(message.includes('Username yang diminta: ardra_1\nPassword: '+password));
  assert.doesNotMatch(message,/PRIVATE_TOKEN|Konfirmasi password/);
  assert.equal(tab.opener,null);
  const denied=findButton(Interactive({order,draft:valid,onPrepare:async()=>false}));
  denied.props.onClick();await Promise.resolve();await Promise.resolve();
  assert.deepEqual(calls.slice(2).map(c=>c[0]),['open','close']);
  const expired=renderToStaticMarkup(createElement(Qris,{order:{...order,status:'expired'},draft:valid}));
  assert.doesNotMatch(expired,/Password%3A|PRIVATE_TOKEN|P%40ss/);
 }finally{if(prior===undefined)delete globalThis.window;else globalThis.window=prior}

});
test('manual payment uses the same solid style as DOKU with its own QR icon',()=>{
 const checkout=read('components/sc-checkout.tsx');
 assert.match(checkout,/<button className="solid"[^<]+<QrCode [^>]+\/> Bayar Manual/);
 assert.match(checkout,/name="password" defaultValue=\{credentials\?\.password/);
});
