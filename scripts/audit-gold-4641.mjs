// node scripts/audit-gold-4641.mjs Golden-Diagnostic-XAUUSD-1797478170.json > audit.csv
import fs from 'node:fs';
import {combinedRows,combinedDaily} from '../lib/golden-combined.mjs';
import {goldM5ReleaseIssue} from '../lib/golden-engine.mjs';
import {goldenWibDay} from '../lib/golden-daily.mjs';
import {calculate} from '../server/golden-shared.mjs';
const d=JSON.parse(fs.readFileSync(process.argv[2]));
const a=JSON.parse(fs.readFileSync('audit-4640.json'));
const day='2026-12-16';
const time=t=>Number.isFinite(t)?new Date((t+25200)*1000).toISOString().slice(0,19).replace('T',' '):'';
const original=combinedRows({...d,market:{id:d.market},replayReport:d.replay}).filter(s=>goldenWibDay(s.createdAt)===day);
const bars=a.frames['5m'];
function reason(s){
 const index=bars.findIndex(b=>b.end===s.sourceClosedAt);
 if(s.timeframe==='5m'&&(index<2||s.sourceClosedAt>s.createdAt))throw Error(s.id);
 return goldM5ReleaseIssue(s,bars,index);
}
const replay=calculate('XAUUSD',{report:{signals:[]},newsSchedule:a.newsSchedule},a.frames,null,[],a.asOf).replayReport.signals.filter(s=>!s.reverseAtActivation&&goldenWibDay(s.createdAt)===day);
const print=values=>console.log(values.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(','));
print(['Data','Sumber','Versi','Rilis WIB','Terisi WIB','Selesai WIB','TF','Arah','Entry','TP','SL awal','Exit','Hasil','Net R','Skor','Filter v4.6.41','Metode','ID']);
for(const [name,rows] of [['Riwayat gabungan',original],['Simulasi filter pada riwayat',original.filter(s=>!reason(s))],['Replay teknikal baru',replay]]){
 const {issued:m}=combinedDaily(rows,d.asOf).days[day];
 console.error(name,m.totalSignals,m.closed,m.takeProfits,m.stopLosses,m.cutProfits,m.cutLosses,m.cancelled,m.unresolved,m.winRate,m.netR);
 for(const s of rows.sort((a,b)=>a.createdAt-b.createdAt)){
  print([name,s.mode==='technical-replay'?'SIM':'LIVE',s.version,time(s.createdAt),time(s.filledAt),time(s.resolvedAt),s.timeframe,s.side,s.entry,s.tp,s.sl,s.exit,s.status==='cut'?s.r>0?'CUT PROFIT':s.r<0?'CUT LOSS':'BE':s.status.toUpperCase(),s.r,s.score,name==='Replay teknikal baru'?'Rilis ulang di replay':reason(s)||'Lolos',s.method,s.id]);
 }
}
