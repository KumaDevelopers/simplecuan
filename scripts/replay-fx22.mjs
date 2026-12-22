import {writeFileSync,readFileSync} from 'node:fs';
import {start,hour,replay} from '../server/replay-fx22.mjs';
import {symbols} from '../server/premium.mjs';
const asOf=Math.min(start+24*hour,Math.floor(Date.now()/3600000)*hour);
const saved=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):null;
const input=saved?.input??saved??{asOf,data:{}};
if(!process.argv[2]){
 for(const id of symbols){
  console.log('M15',id);
  const url=new URL('https://biquote.io/api/'+id+'/ohlc');
  url.search=new URLSearchParams({interval:'15m',limit:'200',to:new Date((asOf-1)*1000).toISOString()});
  const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(id+' HTTP '+response.status);
  input.data[id]=(await response.json()).bars.map(r=>{
   const time=Date.parse(r.openTime)/1000;
   return {time,end:time+900,closed:!r.isOpen,open:+r.open,high:+r.high,low:+r.low,close:+r.close};
  });
 }
}
const report=replay(input.data,input.asOf);
for(const gap of report[0].gaps)console.warn('H1 tidak lengkap, lewati setup yang memakainya',gap.id,new Date((gap.time+25200)*1000).toISOString().slice(0,16),'WIB');
console.table(report.map(x=>({model:x.model,order:x.issued,terbuka:x.pending,expired:x.expired,selesai:x.gross.n,wr:x.gross.wr,pip:x.gross.net,pipBiaya3:x.after3.net})));
const wib=x=>x?new Date((x+25200)*1000).toISOString().slice(0,16).replace('T',' '):'';
const csv=['Model,Pair,Arah,Rilis WIB,Fill WIB,Selesai WIB,Status,Entry,SL,TP,Exit,Pip bruto,Pip biaya 3,Batas WIB'];
for(const r of report)for(const s of r.rows)csv.push([r.model,s.market,s.side,wib(s.createdAt),wib(s.filledAt),wib(s.resolvedAt),s.status,s.entry,s.sl,s.tp,s.exit,s.pips,s.pips==null?'':(s.pips-3).toFixed(1),wib(r.end)].join(','));
const tag=wib(report[0].end).replace(/\D/g,'');
writeFileSync('SIM22-'+tag+'.csv',csv.join('\r\n'));
writeFileSync('SIM22-'+tag+'.json',JSON.stringify({input,report},null,2));
console.log('SIM rilis 22 Des, posisi awal kosong. Batas candle WIB',wib(report[0].end));
