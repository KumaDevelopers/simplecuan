import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from '../lib/workspace-alerts.mjs';
import {eveningSelection} from '../server/premium.mjs';
test('no historic flood, distinct IDs, cumulative badges and read state',()=>{
 const a={id:'a'},b={id:'b'},c={id:'c'};
 const first=reconcile(null,[a],false);assert.deepEqual(first.fresh,[]);
 const second=reconcile(first.state,[a,b,b],false);assert.deepEqual(second.fresh,['b']);
 const third=reconcile(second.state,[c,a,b],false);assert.deepEqual(third.state.unread,['c','b']);
 const read=reconcile(third.state,[a,b,c],true);assert.deepEqual(read.state.unread,[]);
 assert.deepEqual(reconcile(read.state,[a,b,c],false).fresh,[]);
 assert.deepEqual(reconcile(null,[a],false,true).state.unread,['a']);
});
test('same EUR direction at final release, independent of trade outcomes',()=>{
 const a={market:'EURUSD',score:78,side:'buy',sourceClosedAt:1797854400};
 const b={...a,market:'EURJPY',score:76};
 const c={...b,side:'sell'},d={...b,market:'GBPJPY'};
 assert.deepEqual(eveningSelection([b,a]),[a]);
 assert.deepEqual(eveningSelection([b],[a]),[]);
 assert.equal(eveningSelection([a,c,d]).length,3);
 assert.equal(eveningSelection([a,b].map(s=>({...s,sourceClosedAt:s.sourceClosedAt-3600}))).length,2);
});
import {readFileSync} from 'node:fs';
import ts from 'typescript';
test('scheduled predictions excluded until ready, public scope never queries private sources',async()=>{
 const src=readFileSync('app/api/notifications/route.ts','utf8');
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const calls=[],exports={};
 const sql=async(parts,...args)=>{
  calls.push([parts.join('?'),args]);
  if(parts[0].includes('reveal_at'))return [{ready:true,id:'live',title:'Tayang'},{ready:false,id:'later',delay:6,title:'Rahasia'}];
  return [];
 };
 new Function('exports','require',code)(exports,name=>name.endsWith('member-auth')?{identity:req=>req.user,database:()=>sql}:{privateJson:x=>x,fail:()=>null});
 const pub=await exports.GET({});
 assert.equal(calls.length,1);assert.match(calls[0][0],/audience='public'/);assert.equal(calls[0][1][0],false);
 assert.deepEqual(pub,{prediksi:[{id:'live',title:'Tayang'}],next:6});
 const member=await exports.GET({user:{username:'demo',role:'member'}});
 assert.equal(calls.length,4);assert.equal(member.prediksi.length,1);assert.equal(member.username,'demo');
});
