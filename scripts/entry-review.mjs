import {runEntries} from '../server/entry-replay.mjs';
import fs from 'node:fs';
const out={};
for(const id of ['BTCUSDT','XAUUSD']){
 const data=JSON.parse(fs.readFileSync(process.argv[id==='BTCUSDT'?2:3]));
 const until=id==='BTCUSDT'?1797945547:1797946435;
 for(const tf of ['5m','15m','30m','1h','4h','1d','1w',...(id==='XAUUSD'?['1m']:[])]){
  const bars=data[tf];
  if(!bars?.length||bars.some((b,i)=>!Number.isFinite(b.time)||!(b.end>b.time)||i>0&&b.time<=bars[i-1].time))throw Error('Invalid '+id+' '+tf);
 }
 out[id]={until};
 for(const name of ['old','new']){
  out[id][name]=runEntries(id,data,until,name==='old').map(s=>({...s,mode:'technical-replay',id:'review-'+name+'-'+s.id}));
 }
}
fs.writeFileSync('server/entry-review.json',JSON.stringify(out));
