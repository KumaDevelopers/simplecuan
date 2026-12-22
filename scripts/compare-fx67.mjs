import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {symbols,premium67,premium66,setup,advance,eveningSelection} from '../server/premium.mjs';
import {pip,day,done} from '../lib/market-policy.mjs';
const out=(process.argv[4]||'results')+'/';mkdirSync(out,{recursive:true});
const dir=process.argv[2]||'/tmp/fx', mode=process.argv[3]||'train';
function read(s,w){
 try{
 const rows=gunzipSync(readFileSync(dir+'/'+s+w+'.gz')).toString().trim().split(/\r?\n/).slice(1).map(line=>{
 const [date,...v]=line.split(','),time=Date.parse(date+' UTC')/1000;
 const [o,h,l,c,a,b,d,e]=v.map(Number);
 return {time,end:time+3600,open:(o+a)/2,high:(h+b)/2,low:(l+d)/2,close:(c+e)/2,closed:true,spread:(a-o)/pip(s),endSpread:(e-c)/pip(s)}
 }).filter(b=>new Date(b.time*1000).getUTCDay()!==6);
 return rows.length>=115&&rows.every((x,i)=>x.spread>=0&&x.endSpread>=0&&x.high>=x.low)?rows:null
 }catch{return null}
}
const weeks=[],pool=new Map();
for(let w=1;w<=50;w++){
 if(mode==='train'&&w>17||mode==='valid'&&(w<32||w>39)||mode==='test'&&w<40)continue;
 const sets=symbols.map(s=>read(s,w));if(sets.some(x=>!x))continue;
 const common=sets[0].filter(b=>sets.every(series=>series.some(k=>k.time===b.time)));
 const first=common.findLastIndex((b,i)=>i>0&&b.time-common[i-1].time!==3600);
 const span=common.slice(Math.max(0,first));
 if(span.length<100)continue;
 const keep=new Set(span.map(b=>b.time));
 weeks.push([w,span.length]);
 for(const [i,s] of symbols.entries()){
 const bars=sets[i].filter(x=>keep.has(x.time));
 for(let j=13;j<bars.length;j++){
 const t=bars[j].end,window=bars.slice(j-13,j+1),raw=setup(s,window,t);
 if(!raw)continue;
 if(!pool.has(t))pool.set(t,[]);
 pool.get(t).push({raw,bars,j,t,window})
 }
 }
}
console.log('weeks',weeks, 'bars',weeks.reduce((v,x)=>v+x[1]*9,0));
const times=[...pool.keys()].sort((a,b)=>a-b);
function calc(cfg){
 let last={},trades=[],issued=0,missing=0;
 for(const t of times){
 const ranked=pool.get(t).flatMap(({raw,bars,j,window})=>{
 const s=raw.market,prior=last[s];
 if(prior&&(prior.resolvedAt>t||prior.createdAt+14400>t))return [];
 const q=adapt(raw,window,cfg);
 return q?[q]:[];
 }).sort((a,b)=>b.score-a.score||a.market.localeCompare(b.market)).slice(0,3);
 for(const signal of eveningSelection(ranked)){
 const {bars,j}=pool.get(t).find(x=>x.raw.market===signal.market);
 const out=advance(signal,bars.slice(j+2));
 issued++;last[signal.market]=out;
 if(!done(out)){if(out.status!=='expired')missing++;continue}
 const cost=(bars.find(b=>b.end===out.filledAt).spread+bars.find(b=>b.end===out.resolvedAt).endSpread)/2;
 trades.push({symbol:out.market,date:day(t),issuedAt:t,filledAt:out.filledAt,resolvedAt:out.resolvedAt,side:out.side,status:out.status,entry:out.entry,exit:out.exit,gross:out.pips,spread:+cost.toFixed(3),net:+(out.pips-cost-.5).toFixed(3)})
 }
 }
 return {cfg,issued,missing,trades,...stats(trades)}
}
function stats(a){
 let win=0,gain=0,loss=0,peak=0,dd=0;
 for(const b of [...a].sort((x,y)=>x.resolvedAt-y.resolvedAt)){
 if(b.net>0){win++;gain+=b.net}else loss+=b.net;
 peak=Math.max(peak,gain+loss);dd=Math.max(dd,peak-gain-loss)
 }
 const round=n=>+n.toFixed(2);
 return {n:a.length,win,wr:round(100*win/a.length),gain:round(gain),loss:round(loss),net:round(gain+loss),dd:round(dd)}
}

function adapt(raw,bars,cfg){
 if(!cfg)return premium66(raw,bars);
 if(cfg==='67')return premium67(raw,bars);
 const [end,filter,ratio,early]=cfg;
 const d=raw.side==='buy'?1:-1,p=pip(raw.market),b=bars.at(-1);
 const trend=d*(b.close-bars[0].open)/raw.atr,body=d*(b.close-b.open)/raw.atr;
 if((b.end/3600+7)%24>=end||trend<0)return null;
 if(filter===1&&body<0||filter===2&&body>0||filter===3&&trend<1||filter===4&&trend<2||filter===5&&raw.score<75||filter===6&&raw.score>80)return null;
 const risk=Math.round(Math.abs(raw.entry-raw.sl)/p),target=Math.ceil(ratio*(risk+3)+3);
 return {...raw,early,tp:+(raw.entry+d*target*p).toFixed(p===.01?3:5),version:early?'early-cut':'4.6.67',netRR:(target-3)/(risk+3)};
}
function report(r){
 const {trades,...summary}=r;console.log(JSON.stringify(summary));
}
const old=calc(null); report(old);
if(['train','valid'].includes(mode)){
 const a=[];
 for(const end of [15,17,20])for(const filter of [0,1,2,3,4,5,6])for(const ratio of [1,1.25,1.5]){
 const {trades,...summary}=calc([end,filter,ratio]);a.push(summary)}
 writeFileSync(out+mode+'.json',JSON.stringify(a));
}
const models={old,strict:calc([15,6,1]),trend:calc([20,4,1]),strong:calc([20,6,1.5]),morning:calc([15,6,1,true]),flex:calc([20,4,1,true]),medium:calc([20,6,1.25])};
if(JSON.stringify(calc('67').trades)!==JSON.stringify(models.strict.trades))throw Error('Engine mismatch');
for(const [name,r] of Object.entries(models)){
 console.log(name,r.n,r.wr,r.net,r.dd,Math.round(r.gain/r.win*100)/100,Math.round(r.loss/(r.n-r.win)*100)/100);
 const pairs=Object.fromEntries(symbols.map(s=>[s,stats(r.trades.filter(b=>b.symbol===s))]));
 writeFileSync(out+mode+'-'+name+'.json',JSON.stringify({...r,pairs,weeks}));
}
