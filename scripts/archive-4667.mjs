import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {symbols} from '../server/premium.mjs';
import {replayCandidates,selectReplay} from '../server/premium-history.mjs';
import {midnight} from '../lib/market-history.mjs';
const orders=symbols.flatMap(id=>{
 const bars=[49,50].flatMap(w=>gunzipSync(readFileSync((process.argv[2]||'fx')+'/'+id+w+'.gz')).toString().trim().split(/\r?\n/).slice(1).map(line=>{
 const [date,...v]=line.split(','),time=Date.parse(date+' UTC')/1000;
 const [o,h,l,c,a,b,d,e]=v.map(Number);
 return {time,end:time+3600,open:(o+a)/2,high:(h+b)/2,low:(l+d)/2,close:(c+e)/2,closed:true}
 }));
 if(bars.length<230)throw Error(id);
 return replayCandidates(id,{'1h':bars,'15m':[],'4h':[],'1d':[]},midnight('2026-12-11'),midnight('2026-12-19')).candidates
});
const rows=selectReplay(orders);
console.log(rows.length,new Set(rows.map(s=>s.market)).size,rows.filter(s=>s.status==='expired').length,rows.filter(s=>!s.resolvedAt).length,rows.filter(s=>s.status==='unresolved').length)
writeFileSync('server/premium-dec-4667.json',JSON.stringify(rows,null,2))
