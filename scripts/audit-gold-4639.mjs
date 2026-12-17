// node scripts/audit-gold-4639.mjs audit-4639.json
import fs from 'node:fs';
import {calculate} from '../server/golden-shared.mjs';
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const wib=t=>new Date((t+25200)*1000).toISOString().slice(0,19).replace('T',' ');
console.log('Simulasi,Versi,Terbit WIB,Selesai WIB,TF,Arah,Metode,Entry,SL,TP,Exit,Hasil,Net R');
for(const variant of ['M1 tersedia + M5','M5 14-16 Des']){
 const {frames,newsSchedule,asOf}=structuredClone(data);
 if(variant.startsWith('M5'))frames['1m']=frames['1m'].filter(b=>wib(b.time)>='2026-12-17');
 const r=calculate('XAUUSD',{report:{signals:[]},newsSchedule},frames,null,[],asOf).replayReport;
 for(const s of r.signals.filter(s=>['tp','sl','cut'].includes(s.status)&&wib(s.resolvedAt)>='2026-12-14').sort((a,b)=>a.resolvedAt-b.resolvedAt)){
   const status=s.status==='cut'?(s.r>0?'CUT PROFIT':s.r<0?'CUT LOSS':'BE'):s.status.toUpperCase();
   console.log([variant,r.version,wib(s.createdAt),wib(s.resolvedAt),s.timeframe,s.side,s.method,s.entry,s.sl,s.tp,s.exit,status,s.r].join(','));
 }
}
