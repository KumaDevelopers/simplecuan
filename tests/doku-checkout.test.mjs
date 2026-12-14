import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {signature,verifiedNotification,paymentStatus,customerDetails,validInvoice,validRecovery,checkoutUrl} from '../lib/doku.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const cfg={clientId:'MCH-TEST',secret:'test-secret'},id='SC'+'a'.repeat(26),body=JSON.stringify({order:{invoice_number:id,amount:100000},transaction:{status:'SUCCESS'}}),req='test-id',timestamp='2026-12-14T01:00:00Z',target='/api/checkout/webhook';
const sig=()=>signature({...cfg,requestId:req,timestamp,target,body});
const headers=()=>new Headers({'Client-Id':cfg.clientId,'Request-Id':req,'Request-Timestamp':timestamp,'Signature':sig()});
test('DOKU non-SNAP signing uses exact raw body and newline-delimited request headers',()=>{
 const digest=createHash('sha256').update(body).digest('base64');
 const raw=`Client-Id:MCH-TEST\nRequest-Id:test-id\nRequest-Timestamp:${timestamp}\nRequest-Target:${target}\nDigest:${digest}`;
 assert.equal(sig(),'HMACSHA256='+createHmac('sha256',cfg.secret).update(raw).digest('base64'));
 assert.equal(signature({...cfg,requestId:req,timestamp,target}),'HMACSHA256='+createHmac('sha256',cfg.secret).update(raw.split('\nDigest:')[0]).digest('base64'));
});
test('reject modified body, wrong merchant, invalid signature, wrong webhook path',()=>{
 assert.equal(verifiedNotification(headers(),body,target,cfg),true);
 assert.equal(verifiedNotification(headers(),body+' ',target,cfg),false);
 assert.equal(verifiedNotification(headers(),body,target,{...cfg,clientId:'other'}),false);
 assert.equal(verifiedNotification(headers(),body,'/other',cfg),false);
 const h=headers();h.set('signature','HMACSHA256=forged');assert.equal(verifiedNotification(h,body,target,cfg),false);
});
test('successful status requires matching invoice, exact IDR amount and a settled payment, not just authorization',()=>{
 const order={id,amount:100000},data=JSON.parse(body);
 assert.equal(paymentStatus(data,order),'SUCCESS');
 assert.equal(paymentStatus({...data,order:{...data.order,amount:'100000.00'}},order),'SUCCESS');
 for(const amount of [1,'100000.01','1e5','',null,true])assert.equal(paymentStatus({...data,order:{...data.order,amount}},order),null);
 assert.equal(paymentStatus({...data,order:{...data.order,invoice_number:'wrong'}},order),null);
 assert.equal(paymentStatus({...data,order:{...data.order,currency:'USD'}},order),null);
 assert.equal(paymentStatus({...data,service:{id:'CREDIT_CARD_AUTHORIZE'}},order),null);
 assert.equal(paymentStatus({...data,transaction:{status:'PENDING'}},order),'PENDING');
 assert.equal(paymentStatus({...data,transaction:{status:'FAKE'}},order),null);
});
test('validate customer info, normalize Indonesian phone, and block untrusted payment URLs',()=>{
 assert.deepEqual(customerDetails({name:' Andi  Test ',email:'ANDI@example.com',phone:'0812-3456-7890'}),{name:'Andi Test',email:'andi@example.com',phone:'6281234567890'});
 assert.equal(customerDetails({name:'x',email:'bad',phone:'abc'}),null);
 assert.equal(checkoutUrl('https://jokul.doku.com/checkout/test'),'https://jokul.doku.com/checkout/test');
 assert.equal(checkoutUrl('https://sandbox.doku.com/checkout-link-v2/test'),'https://sandbox.doku.com/checkout-link-v2/test');
 for(const url of ['http://jokul.doku.com/test','https://jokul.doku.com.evil.com/','https://user@jokul.doku.com/','javascript:alert(1)'])assert.equal(checkoutUrl(url),null);
 assert.ok(validInvoice(id));assert.ok(!validInvoice(id+'a'));assert.ok(validRecovery('a'.repeat(64)));assert.ok(!validRecovery('short'));
});
test('only verified paid orders can claim once; SQL serializes seat allocation and fulfilment',()=>{
 const sql=read('db/doku-checkout.sql').replace(/\\073/g,';').replace(/''/g,"'");
 assert.match(sql,/LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE/);
 assert.match(sql,/o.status<>'paid' OR o.paid_at IS NULL/);
 assert.match(sql,/IF o.paid_at IS NOT NULL THEN RETURN o.status/);
 assert.match(sql,/UPDATE sc_doku_orders SET status='completed',owner_username=p_username/);
 assert.match(sql,/CASE WHEN o.plan='lifetime' THEN NULL ELSE now\(\)\+make_interval/);
 assert.match(sql,/greatest\(now\(\),v_expiry\)\+make_interval/);
 assert.match(sql,/NOT EXISTS\(SELECT 1 FROM sc_doku_orders WHERE reserved_slot=candidate\)/);
 assert.ok(!read('db/doku-checkout.sql').includes('$$'));
});
test('browser status cannot mark payment paid; server validates signed webhook and checks status directly',()=>{
 const api=read('app/api/checkout/route.ts'),webhook=read('app/api/checkout/webhook/route.ts'),server=read('server/doku.ts');
 assert.match(api,/hashToken\(token\)/);assert.match(api,/httpOnly:true,secure,sameSite:'lax'/);assert.match(api,/getPlan\(data.plan\)/);assert.match(api,/order.status!=='paid'/);
 assert.doesNotMatch(api,/sc_doku_paid/);assert.match(webhook,/verifiedNotification\(request.headers,raw/);assert.match(webhook,/paymentStatus\(data,order\)/);assert.match(server,/\/orders\/v1\/status\//);
 assert.match(read('app/api/renewal/route.ts'),/Gunakan halaman pembayaran DOKU/);
 assert.match(read('app/api/members/route.ts'),/NOT EXISTS \(SELECT 1 FROM sc_doku_orders WHERE reserved_slot=free.candidate\)/);
});
test('checkout forms and logo animation replace spinner, without changing promo prices',()=>{
 const page=read('components/sc-checkout.tsx');assert.match(page,/Nama lengkap/);assert.match(page,/Nomor WhatsApp/);assert.match(page,/name="email"/);assert.match(page,/status==='paid'&&order.kind==='signup'/);
 const logout=read('components/sc-session-watch.tsx');assert.match(logout,/sc-session-symbol.*simplecuan.svg/);assert.doesNotMatch(logout,/LoaderCircle|sc-session-progress/);assert.match(read('components/sc-membership.tsx'),/\/checkout\?plan=/);
});
