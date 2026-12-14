import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accessDurations,getAccessDuration,plans,getPlan} from '../lib/membership.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('admin can grant exactly 1 through 12 calendar months or lifetime',()=>{
 assert.deepEqual(accessDurations.map(p=>p.months),[1,2,3,4,5,6,7,8,9,10,11,12,0]);
 assert.equal(new Set(accessDurations.map(p=>p.id)).size,13);
 for(const duration of accessDurations){assert.equal(getAccessDuration(duration.id),duration);assert.equal(duration.name,duration.months?`${duration.months} Bulan`:'Selamanya');}
});
test('existing duration IDs remain valid and invalid inputs are rejected',()=>{
 for(const [id,months] of [['quarter',3],['year',12],['lifetime',0]])assert.equal(getAccessDuration(id).months,months);
 for(const id of ['month_0','month_13','month_-1','month_01','legacy','',null,undefined,0,6,{},'__proto__'])assert.equal(getAccessDuration(id),undefined);
});
test('checkout still accepts only the three existing promo plans',()=>{
 assert.deepEqual(plans.map(p=>[p.id,p.price]),[['quarter',100000],['year',250000],['lifetime',1000000]]);
 for(const p of accessDurations)if(!['quarter','year','lifetime'].includes(p.id))assert.equal(getPlan(p.id),undefined);
 assert.match(read('app/api/renewal/route.ts'),/getPlan\(data.plan\)/);
});
test('create, restore and update use validated duration and database calendar months',()=>{
 const api=read('app/api/members/route.ts');
 assert.match(api,/const plan = getAccessDuration\(data\?\.plan\)/);
 assert.equal((api.match(/make_interval\(months=>\$\{plan.months\}\)/g)||[]).length,3);
 assert.equal((api.match(/CASE WHEN \$\{plan.months\}=0 THEN NULL ELSE now\(\)/g)||[]).length,3);
 assert.match(api,/if \(data\?\.action === "set_plan"\)/);assert.match(api,/if \(data\?\.action === "restore"\)/);
});
test('both admin selectors share the same options and existing schema accepts custom duration IDs',()=>{
 const ui=read('components/sc-admin.tsx');
 assert.equal((ui.match(/accessDurations\.map\(/g)||[]).length,2);
 assert.match(ui,/getAccessDuration\(member.membership_plan\)/);
 assert.match(read('db/membership.sql'),/ADD COLUMN IF NOT EXISTS membership_plan text NOT NULL DEFAULT 'legacy';/);
});
