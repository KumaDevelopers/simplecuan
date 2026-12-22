import data from './fx22-m15.json' with {type:'json'};
import {start,hour,replay} from './replay-fx22.mjs';
import {symbols} from './premium.mjs';
import {validBar} from '../lib/instruments.mjs';

// Biquote M15, 21 Dec 23:00 through 22 Dec 22:00 WIB. Never write to the LIVE book.
const baseline=start+22*hour;
const last=start+24*hour;
const archive=Object.fromEntries(symbols.map(id=>[id,data[id].map(([time,open,high,low,close])=>
 ({time,end:time+900,closed:true,open,high,low,close}))]));
function calculate(bars,end){
 const models=replay(bars,end).map(({model,rows})=>({model,rows}));
 return {end,models};
}
export function fx22Reader(){
 let current=calculate(archive,baseline),nextTry=0,busy=null;
 async function extend(history,end){
  const full={};
  await Promise.all(symbols.map(async id=>{
   const tail=await history(id,'15m',16,end);
   full[id]=archive[id].concat(tail.filter(b=>b.closed&&b.time>=baseline&&b.end<=end&&validBar(b)));
  }));
  for(let t=end;t>current.end;t-=hour){
   try{current=calculate(full,t);break}catch{/* only publish a complete nine-pair hour */}
  }
 }
 return async function read(history,now=Math.floor(Date.now()/1000)){
  const end=Math.min(last,Math.floor(now/hour)*hour);
  if(end<baseline)throw Error('Arsip 22 Des belum siap');
  if(current.end<end&&now>=nextTry&&!busy){
   nextTry=now+300;
   busy=extend(history,end).catch(()=>{}).finally(()=>{busy=null});
  }
  if(busy)await busy;
  return {...current,partial:current.end<end};
 };
}
export const readFx22=fx22Reader();
