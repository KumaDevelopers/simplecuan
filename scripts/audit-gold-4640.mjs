// node scripts/audit-gold-4640.mjs audit-4640.json > SIM-Gold-4640.csv
import fs from 'node:fs';
import {calculate} from '../server/golden-shared.mjs';
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const wib=t=>Number.isFinite(t)?new Date((t+25200)*1000).toISOString().slice(0,19).replace('T',' '):'';
console.log('Simulasi,Versi,Terbit WIB,Entry WIB,Selesai WIB,TF,Arah,Metode,Setup,Entry,SL,TP,Exit,Status,Net R,Alasan');
for(const variant of ['M1 tersedia + M5','M5 14-16 Des']){
 const {frames,newsSchedule,asOf}=structuredClone(data);
 if(variant.startsWith('M5'))frames['1m']=frames['1m'].filter(b=>wib(b.time)>='2026-12-17');
 const r=calculate('XAUUSD',{report:{signals:[]},newsSchedule},frames,null,[],asOf).replayReport;
 for (const [date,g] of Object.entries(r.daily.days)) {
  if(date<'2026-12-14')continue;
  const o=g.outcomes;
  console.error(variant,r.version,date,'fills',g.fills,'closed',o.closed,'wins',o.wins,'tp',o.takeProfits,'cp',o.cutProfits,'sl',o.stopLosses,'cl',o.cutLosses,'net',o.netR,'unresolved',o.unresolved);
 }
 for(const s of r.signals.filter(s=>!s.reverseAtActivation&&wib(s.resolvedAt??asOf)>='2026-12-14').sort((a,b)=>a.createdAt-b.createdAt)){
   const status=s.status==='cut'?(s.r>0?'CUT PROFIT':s.r<0?'CUT LOSS':'BE'):s.status.toUpperCase();
   console.log([variant,r.version,wib(s.createdAt),wib(s.filledAt),wib(s.resolvedAt),s.timeframe,s.side,s.method,s.priceAction?.route,s.entry,s.sl,s.tp,s.exit,status,s.r,'"'+(s.resolution??'').replaceAll('"','""')+'"'].join(','));
 }
}
