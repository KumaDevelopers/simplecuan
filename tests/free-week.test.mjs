import test from 'node:test';
import assert from 'node:assert/strict';
import {distribute} from '../lib/market-policy.mjs';
import {report,monthReport} from '../lib/free-report.mjs';
import {dueWeek,weeklyText,autoRecap,recapCommand} from '../server/free-report.mjs';
const t=Date.parse('2026-12-30T09:00:00+07:00')/1000;
const live=(id,now=t)=>({id,mode:'live',market:'BTCUSDT',createdAt:now-1,filledAt:now,status:'active',score:75});
const finish=(id,pips,at=t)=>({...live(id),sharedAt:t,status:pips>0?'tp':'sl',resolvedAt:at,pips});
test('Two slots, carry 20, fresh allowance next day, no duplicate after missing data',()=>{
 let a=distribute([],[live('a')],t);
 let b=distribute(a.rows,[finish('a',-20),live('b')],t+1,[],a.quota);
 let c=distribute(b.rows,[finish('b',40),live('c')],t+2,[],b.quota);
 assert.deepEqual([c.net,c.released,c.remaining,c.rows.length],[20,2,20,2]);
 let d=distribute([], [live('c')],t+4,[],c.quota);
 assert.equal(d.released,2);assert.equal(d.rows.length,0);
 let e=distribute(c.rows,[live('c',t+86400)],t+86400,[],c.quota);
 assert.deepEqual([e.target,e.released,e.carry],[60,1,20]);
 let f=distribute(e.rows,[finish('c',60,t+86401),live('d',t+86401)],t+86401,[],e.quota);
 assert.equal(f.remaining,0);assert.equal(f.released,1);
});
test('First TP 40 stops publication, next day target resets',()=>{
 const a=distribute([finish('a',40)],[live('b')],t);
 assert.equal(a.released,1);assert.equal(distribute([],[],t+86400,[],a.quota).target,40);
});
test('Only published closed signals count, clipped weeks, Sunday night cutoff',()=>{
 const sun=Date.parse('2027-01-03T23:00:00+07:00')/1000;
 const a=finish('a',-20),b=finish('b',40),rows=[a,a,b,live('x'),{...b,id:'never',sharedAt:null},finish('future',100,sun+1)];
 assert.equal(dueWeek(sun-1,1380),null);assert.equal(dueWeek(sun,1380),'2026-12-28');
 const r=report(rows,'2026-12-28','2027-01-03',sun);
 assert.equal(r.net,20);assert.equal(r.n,2);assert.equal(r.days.length,7);
 assert.match(weeklyText(r,sun),/Minggu 03\/01\/2027/);
 const m=monthReport(rows,'2026-12',sun);
 assert.equal(m.weeks[0].end,'2026-12-06');assert.equal(m.weeks.at(-1).end,'2026-12-31');assert.equal(m.net,20);
});
test('Admin preview, automatic deduplication and off toggle with mocked SQL and Telegram',async()=>{
 process.env.ORLENA_FX_CHAT_ID='-100123456';process.env.ORLENA_TOKEN='mock';
 let enabled=true,claim=false,count=0;
 const sql=async(strings,...args)=>{
  const q=strings.join('?');
  if(q.includes('sc_bot_config'))return [{enabled:true}];
  if(q.includes('INSERT INTO sc_free_recap'))enabled=args[0];
  if(q.includes('sc_free_recap'))return [{enabled,minute:1380}];
  if(q.includes('to_regclass'))return [{recent:[finish('a',40)]}];
  if(q.includes('INSERT INTO sc_telegram_delivery')){if(claim)return [];claim=true;return [{}]}
  return [];
 };
 const api=async()=>{count++;return {message_id:1}};
 const sun=Date.parse('2027-01-03T23:00:00+07:00')/1000;
 assert.match(await recapCommand(sql,api,['lihat'],sun),/Total neto \+40/);
 await recapCommand(sql,api,['off'],sun);await autoRecap(sql,api,sun);assert.equal(count,0);
 await recapCommand(sql,api,['on'],sun);await autoRecap(sql,api,sun);await autoRecap(sql,api,sun+60);
 await recapCommand(sql,api,['kirim'],sun);assert.equal(count,1);
});
test('Carry increases the target but never opens a third slot tomorrow',()=>{
 const now=t+86400;
 const prior={day:'2026-12-30',debt:20,ids:['a','b'],carry:0};
 const first=distribute([],[live('c',now)],now,[],prior);
 const end=(id,pips)=>({...live(id,now),status:'tp',resolvedAt:now+2,pips});
 const second=distribute(first.rows,[end('c',10),live('d',now)],now+3,[],first.quota);
 const last=distribute(second.rows,[{...end('d',10),resolvedAt:now+5},live('e',now)],now+6,[],second.quota);
 assert.deepEqual([last.target,last.remaining,last.released,last.rows.length],[60,40,2,2]);
 assert.ok(!last.rows.some(s=>s.id==='e'));
});
