import fs from 'node:fs';
import {calculate} from '../server/golden-shared.mjs';
let rows=new Map();
for(let f of fs.globSync('tests/fixtures/**/*[Xx][Aa][Uu]*json').sort()){
 let a=JSON.parse(fs.readFileSync(f));
 if(!a.frames?.['1m']?.length||!a.frames?.['5m']||!a.asOf)continue;
 let r;try{r=calculate('XAUUSD',null,a.frames,null,[],a.asOf).replayReport;}catch(e){console.log(f,e.message);continue}
 console.log(f,r.signals.length)
 for(let s of r.signals)if(['tp','sl','cut'].includes(s.status)&&(!rows.has(s.id)||rows.get(s.id).at<a.asOf))rows.set(s.id,{...s,at:a.asOf});
}
let x=[...rows.values()];for(let s of x)console.log(new Date((s.createdAt+25200)*1000).toISOString().slice(0,19),s.createdAt,s.timeframe,s.side,s.method,s.status,s.r,s.score,s.trailingExit||'')
console.log(x.length,x.filter(s=>s.r>0).length,x.reduce((a,s)=>a+s.r,0))
