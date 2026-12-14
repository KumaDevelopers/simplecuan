import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plans,getPlan,paidTransaction,reasonMessage} from '../lib/membership.mjs';
import {extendedPreviewText} from '../lib/market-news.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('promo amounts and month equivalents are accurate; unknown plan cannot be ordered',()=>{
 assert.deepEqual(plans.map(p=>[p.price,p.original,p.months,p.monthly]),[[100000,300000,3,'Rp33.333,33'],[250000,750000,12,'Rp20.833,33'],[1000000,3000000,0,null]]);
 assert.equal(getPlan('fake'),undefined);
});
test('payment verification rejects incorrect status, amount, order, currency and fraud',()=>{
 const order={id:'sc-test',amount:100000},verified={order_id:order.id,status_code:'200',gross_amount:'100000.00',currency:'IDR',transaction_status:'settlement',fraud_status:'accept'};
 assert.equal(paidTransaction(verified,order),true);
 assert.equal(paidTransaction({...verified,transaction_status:'capture'},order),true);
 for(const override of [{order_id:'wrong'},{gross_amount:'1.00'},{currency:'USD'},{status_code:'201'},{transaction_status:'pending'},{fraud_status:'deny'},{transaction_status:'capture',fraud_status:undefined}]) assert.equal(paidTransaction({...verified,...override},order),false);
});
test('revocation and expiry provide distinct Indonesian explanations',()=>{
 assert.match(reasonMessage('device_limit'),/Batas perangkat/);assert.match(reasonMessage('expired'),/Masa aktif/);assert.match(reasonMessage('password_changed'),/Kata sandi/);assert.match(reasonMessage('invalid'),/Sesi berakhir/);
});
test('publisher description can exceed the previous 25-word cap without inventing text',()=>{
 const text=Array.from({length:60},(_,i)=>'kalimat'+i).join(' ');assert.equal(extendedPreviewText(text),text);assert.equal(extendedPreviewText('Access denied.'),null);assert.ok(extendedPreviewText('word '.repeat(200)).split(/\s+/).length<=100);assert.ok(extendedPreviewText('word '.repeat(300)).length<=800);
});
test('migration preserves revocation reason, expires invalidated sessions, and locks renewal order',()=>{
 const sql=read('db/membership.sql').replace(/\\073/g,';').replace(/''/g,"'");
 assert.match(sql,/UPDATE sc_member_sessions SET revoked_reason='device_limit',expires_at=LEAST\(expires_at,now\(\)\)/);
 assert.match(sql,/expires_at>now\(\) AND revoked_reason IS NULL AND device_hash<>p_device_hash/);
 assert.match(sql,/WHERE id=p_order AND provider=p_provider FOR UPDATE/);assert.match(sql,/IF o.paid_at IS NOT NULL THEN RETURN o.status/);assert.match(sql,/greatest\(now\(\),coalesce\(v_expiry,now\(\)\)\)\+make_interval/);
 assert.ok(!read('db/membership.sql').includes('$$'));
});
test('expired sessions retain renewal access but cannot pass premium identity',()=>{
 const auth=read('server/member-auth.ts');assert.match(auth,/reason:m.expired\?'expired':null/);assert.match(auth,/return s.reason\?null:s.user/);assert.match(auth,/if\(s.user&&!s.reason\)return null/);
 for(const page of ['app/chart/page.tsx','app/portal/[section]/page.tsx'])assert.match(read(page),/redirect\('\/paket\?reason=expired'\)/);
 assert.match(read('app/api/renewal/webhook/route.ts'),/await reconcileOrder/);assert.match(read('server/renewals.ts'),/paidTransaction\(data,order\)/);
});
