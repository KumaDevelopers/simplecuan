// Run with Node 24: node scripts/check-btc-guard.mjs Golden-Diagnostic-BTCUSDT-....json
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(d.market,'BTCUSDT');
const params={market:d.market,frames:d.frames,frameAvailability:d.frameAvailability,costs:d.costs,mode:'technical-replay',asOf:d.replay.asOf};
const options={oneDirection:true,btcHistory:true,replayFrom:d.replay.metrics.sampleStart-1,qualityFrom:0,compactFrom:0,trendGuard:true,expand:true,limitEntryOffsetPolicy:true,nonGoldProtection:true,wibSessionPolicy:true};
const run=(opt={},fn=evaluateGoldenSignals)=>fn({...params,options:{...options,...opt}}).signals;
const base=run({btcGuard:false}),exits=run({btcGuardEntry:false}),guard=run();
// Mirror the same entry, stop and target distances with the engine's existing STOP execution model.
// Test-only module instance. Never changes the production engine or writes a ledger.
const url=new URL('../lib/golden-engine.mjs?research-h4',import.meta.url);
const hooks=registerHooks({load(u,ctx,next){
 const r=next(u,ctx);
 if(u!==url.href)return r;
 const needle="const sourcePlan=market.id==='BTCUSDT'&&frame==='30m'?{...signal}:signal;";
 assert.ok(String(r.source).includes(needle));
 return {...r,source:String(r.source).replace(needle,`const sourcePlan=market.id==='BTCUSDT'&&['30m','4h'].includes(frame)?{...signal}:signal;
 if(!reasons.length&&market.id==='BTCUSDT'&&frame==='4h'){
 const mirror=reverseBtcM30({...signal,timeframe:'30m'});
 Object.assign(signal,mirror,{timeframe:'4h'});
 }`)};
}});
const reverse=(await import(url)).evaluateGoldenSignals;
hooks.deregister();
const stats=a=>{
 const c=a.filter(s=>['cut','tp','sl'].includes(s.status)),n=c.length,w=c.filter(s=>s.r>0).length;
 return {signals:a.length,closed:n,wins:w,tp:c.filter(x=>x.status==='tp').length,sl:c.filter(x=>x.status==='sl').length,
 cp:c.filter(x=>x.status==='cut'&&x.r>0).length,cl:c.filter(x=>x.status==='cut'&&x.r<0).length,wr:n?(100*w/n).toFixed(2):'-',netR:c.reduce((v,x)=>v+x.r,0).toFixed(4)};
};
const variants={base,exits,guard,mirror:run({btcGuard:false},reverse),mirrorGuard:run({},reverse)};
for(const [k,a] of Object.entries(variants)){
 console.log(k,JSON.stringify(stats(a)), 'H4',JSON.stringify(stats(a.filter(x=>x.timeframe==='4h'))));
}
for(const [k,a] of Object.entries({base,exits,guard})){
 console.log(k);console.table(Object.fromEntries(Object.keys(d.frames).map(f=>[f,stats(a.filter(x=>x.timeframe===f))])));
 for(const x of a.filter(s=>s.btcGuardExit))console.log(x.entry,new Date((x.resolvedAt+25200)*1000).toISOString().slice(0,16),x.exit,x.r,x.resolution);
}
for(const s of exits.filter(s=>s.btcGuardExit)){
 const frames=Object.fromEntries(Object.entries(d.frames).map(([k,a])=>[k,a.filter(b=>b.end<=s.resolvedAt)]));
 const check=evaluateGoldenSignals({...params,frames,asOf:s.resolvedAt,options:{...options,btcGuardEntry:false}}).signals.find(x=>x.id===s.id);
 assert.equal(check?.r,s.r);assert.equal(check?.resolvedAt,s.resolvedAt);
}
console.log('Prefix checks OK');
for(const [name,a] of Object.entries(variants)){
 console.log(name,'H4',a.filter(x=>x.timeframe==='4h'&&x.r!=null).map(x=>[x.side,x.entry,x.r]));
}
for(const a of [base,guard]){
 const brief=a.filter(x=>x.r!=null).map(x=>[x.id,x.entry,x.status,x.r]);
 console.log(JSON.stringify(brief));
}
