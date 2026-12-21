import fs from 'node:fs';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {byId,frames as seconds} from '../lib/instruments.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {sharedOptions} from '../server/golden-shared.mjs';
const root='tests/fixtures/';
const files=['november-btc.json','check464/BTCUSDT.json','check464/XAUUSD.json','xau-snr-dec09.json','xau-conflict-dec09.json',...fs.readdirSync(root+'trend').sort().map(f=>'trend/'+f)];
const data=files.map(f=>JSON.parse(fs.readFileSync(root+f))).sort((a,b)=>a.asOf-b.asOf);
import {goldenRealizedAmount} from '../lib/golden-result-label.mjs';
const round=x=>+x.toFixed(2);
const outputs=[],details=[];
import {afterExit4664} from '../lib/risk-4664.mjs';
for(const policy of ['legacy','release','both','exit','structure']){
const seen=new Map();
for(const raw of data){
 const market=byId[raw.market],asOf=Math.floor(raw.asOf);
 const frames=Object.fromEntries(Object.entries(raw.frames).map(([tf,rows])=>[tf,rows.map(s=>({...s,end:s.time+seconds[tf],closed:true})).filter(s=>s.end<=asOf)]));
 const report=evaluateGoldenSignals({market,frames,asOf,mode:'technical-replay',costs:initialGoldenCosts(market,frames['5m'].at(-1).close),options:{...sharedOptions,btcHistory:true,qualityFrom:0,compactFrom:0,goldIntraday28:true,riskFrom4664:policy==='legacy'?Infinity:0,riskPolicy4664:policy==='release'?undefined:policy}});
 const byTime=new Map(frames['5m'].map(b=>[b.time,b]));
 for(const s of report.signals){
  if(!['tp','sl','cut'].includes(s.status)||!Number.isFinite(s.r)||s.resolvedAt>asOf||seen.has(s.id)||s.reverseAtActivation)continue;
  const pip=s.market==='BTCUSDT'?10:.1,d=s.side==='buy'?1:-1;
  const net=goldenRealizedAmount(s,market).value;
  const old=s.status==='cut'&&s.exit!==s.entry?net:Math.round(d*(s.exit-s.entry)/pip*10)/10;
  const bars=frames['5m'],from=s.fillObservedAt??s.filledAt;
  let partial=null,hit=null;
  const during=bars.filter(b=>b.time>=from&&b.end<s.resolvedAt);
  if(during.length&&during[0].time===from&&during.every((b,i)=>!i||b.time===during[i-1].end)&&during.at(-1).end===s.resolvedAt-300){
    const trigger=during.find(b=>d*(b.close-s.entry)>=.65*Math.abs(s.tp-s.entry));
    partial=trigger?.close?round(.5*net+.5*(d*(trigger.close-s.entry)-s.costs.spread-s.costs.commission-s.costs.slippage)/pip):net;
  }
  hit=afterExit4664(s,byTime,asOf);
  seen.set(s.id,{market:s.market,id:s.id,status:s.status,at:s.resolvedAt,entry:s.entry,exit:s.exit,tp:s.tp,sl:s.sl,tf:s.timeframe,old,net,r:s.r,partial,hit,policy});
 }
}
details.push(...seen.values());
for(const market of ['BTCUSDT','XAUUSD']){
 const a=[...seen.values()].filter(s=>s.market===market).sort((x,y)=>x.at-y.at);
 const sum=(k,b=a)=>round(b.reduce((n,s)=>n+s[k],0));
 const w=a.filter(x=>x.net>0),l=a.filter(x=>x.net<0);
 const partial=a.filter(x=>x.partial!=null);
 const audit=status=>{const t=a.filter(x=>x.status===status&&x.hit!=null&&(status==='sl'||x.net>0));return t.filter(s=>s.hit).length+'/'+t.length};
 let peak=0,draw=0,equity=0;
 for(const x of a){equity+=x.r;peak=Math.max(peak,equity);draw=Math.max(draw,peak-equity)}
 const row={market,policy,n:a.length,w:w.length,wr:round(w.length/a.length*100),tp:a.filter(x=>x.status==='tp').length,sl:a.filter(x=>x.status==='sl').length,old:sum('old'),net:sum('net'),pf:round(sum('net',w)/-sum('net',l)),R:sum('r'),dd:round(draw),missed:audit('cut'),recovery:audit('sl'),partialN:partial.length,full:sum('net',partial),half:sum('partial',partial)};
 outputs.push(row);console.log(JSON.stringify(row));
}
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({outputs,details},null,2));
