import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {startBoardPolling} from '../lib/market-polling.mjs';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(url='/api/market'){
 const document=new EventTarget();document.hidden=false;
 const window=new EventTarget();let time=0,id=0;
 const jobs=new Map(),requests=[],snapshots=[],errors=[];
 const clock={
  setTimeout(fn,ms){jobs.set(++id,{fn,t:time+ms});return id},
  clearTimeout(id){jobs.delete(id)},
 };
 const advance=async ms=>{
  const end=time+ms;
  while(true){
   const next=[...jobs].filter(([,j])=>j.t<=end).sort((a,b)=>a[1].t-b[1].t)[0];
   if(!next)break;
   jobs.delete(next[0]);time=next[1].t;next[1].fn();await flush();
  }
  time=end;await flush();
 };
 const fetcher=(path,opts)=>new Promise((resolve,reject)=>{
  const request={path,opts,respond(data,status=200){resolve({ok:status===200,json:async()=>data})}};
  opts.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
  requests.push(request);
 });
 const poll=startBoardPolling({url,onData:d=>snapshots.push(d),onError:e=>errors.push(e),document,window,fetcher,clock,now:()=>1000+time/1000});
 const fresh=(rows=[])=>({at:1000+time/1000,rows});
 return {document,window,jobs,requests,snapshots,errors,advance,poll,fresh};
}
for(const url of ['/api/market','/api/signals']){
 test(url+' updates active, resolved and daily stats without a page reload',async()=>{
  const f=fixture(url);
  assert.equal(f.requests.length,1);
  assert.equal(f.requests[0].path,url);
  assert.equal(f.requests[0].opts.cache,'no-store');
  f.requests[0].respond(f.fresh([{id:1,status:'active'}]));await flush();
  await f.advance(30000);
  f.requests[1].respond({...f.fresh([{id:1,status:'tp'}]),net:45});await flush();
  assert.equal(f.snapshots[0].rows[0].status,'active');
  assert.equal(f.snapshots[1].rows[0].status,'tp');assert.equal(f.snapshots[1].net,45);
  await f.advance(30000);
  f.requests[2].respond(f.fresh([{id:2,status:'active'}]));await flush();
  assert.equal(f.snapshots[2].rows[0].id,2);
  f.poll.stop();assert.equal(f.jobs.size,0);
 });
}
test('hidden tab pauses polling, returning or reconnecting refreshes immediately, no overlapping reads',async()=>{
 const f=fixture();f.requests[0].respond(f.fresh());await flush();
 f.document.hidden=true;f.document.dispatchEvent(new Event('visibilitychange'));
 await f.advance(90000);assert.equal(f.requests.length,1);
 f.document.hidden=false;f.document.dispatchEvent(new Event('visibilitychange'));
 assert.equal(f.requests.length,2);
 f.window.dispatchEvent(new Event('focus'));f.poll.refresh();
 assert.equal(f.requests.length,2);
 f.requests[1].respond(f.fresh());await flush();
 f.window.dispatchEvent(new Event('online'));assert.equal(f.requests.length,3);
 f.requests[2].respond(f.fresh());await flush();
 f.window.dispatchEvent(new Event('pageshow'));assert.equal(f.requests.length,4);
 f.poll.stop();assert.ok(f.requests[3].opts.signal.aborted);
 await flush();assert.equal(f.jobs.size,0);
});
test('network error, hanging fetch and stale snapshot retry automatically without clearing last good data',async()=>{
 const f=fixture();f.requests[0].respond(f.fresh());await flush();
 await f.advance(30000);f.requests[1].respond({},503);await flush();
 assert.equal(f.errors.at(-1),true);assert.equal(f.snapshots.length,1);
 await f.advance(10000);assert.equal(f.requests.length,3);
 await f.advance(65000);assert.ok(f.requests[2].opts.signal.aborted);
 await f.advance(20000);assert.equal(f.requests.length,4);
 f.requests[3].respond({at:900,rows:[]});await flush();
 assert.equal(f.snapshots.length,1);
 await f.advance(30000);f.requests[4].respond(f.fresh());await flush();
 assert.equal(f.errors.at(-1),false);assert.equal(f.snapshots.length,2);
 f.poll.stop();
});
test('stop aborts the request and prevents any later state updates',async()=>{
 const f=fixture();f.poll.stop();await flush();
 assert.equal(f.errors.length,0);assert.equal(f.snapshots.length,0);
 await f.advance(120000);assert.equal(f.requests.length,1);
});
test('both routes bypass cached responses and use the overdue-worker fallback, scheduler version agrees',()=>{
 const pub=readFileSync(new URL('../app/api/signals/route.ts',import.meta.url),'utf8');
 const member=readFileSync(new URL('../app/api/market/route.ts',import.meta.url),'utf8');
 const wf=readFileSync(new URL('../.github/workflows/simplecuan-signals.yml',import.meta.url),'utf8');
 for(const route of [pub,member]){
  assert.match(route,/force-dynamic/);assert.match(route,/no-store/);assert.match(route,/false,true,afterMarketCommit/);
 }
 assert.match(member,/memberDenied\(req\)/);assert.match(pub,/fxOutcomes,\.\.\.visible/);
 for(const source of [pub,wf])assert.ok(source.includes("BTC-4.6.57_XAU-4.6.46"));
});
