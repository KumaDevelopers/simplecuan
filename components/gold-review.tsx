import {combinedRows,inReview,reviewDecision} from '../lib/golden-combined.mjs';
import {summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import type {GoldenSignal} from '../lib/golden-types';

function result(rows:GoldenSignal[]){
 const m=summarizeGoldenSignals(rows,'combined');
 const rate=m.winRate==null?'—':Number(m.winRate).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
 return `${rows.length} rilis · ${m.closed} selesai · ${m.takeProfits} TP · ${m.stopLosses} SL · WR ${rate}`;
}
export default function GoldReview({state}:{state:Parameters<typeof combinedRows>[0]}){
 if(state.market.id!=='XAUUSD')return null;
 const original=combinedRows(state).filter(inReview);
 if(!original.length)return null;
 const retained=original.filter(s=>!reviewDecision(s).reason);
 const missing=retained.filter(s=>reviewDecision(s).missing).length;
 return <div className="sc-history" style={{lineHeight:1.6,overflowWrap:'anywhere'}}>
 <strong>Simulasi filter · 16 Des 2026 WIB</strong>
 <div>{result(retained)}</div>
 <details><summary>Bandingkan dengan catatan awal ({original.length-retained.length} tersaring)</summary>
 <p>Gabungan awal · {result(original)}</p>
 <p>Filter M5 diterapkan pada tanggal rilis. Hasil sinyal yang lolos tetap mengikuti catatan awal. Tanggal lain tidak berubah.</p>
 {original.map(s=>{
  const issue=reviewDecision(s).reason;
  return issue?<p key={s.id}>{s.side.toUpperCase()} {s.entry} · {s.status==='cut'?(Number(s.r)<0?'CUT LOSS':'CUT PROFIT'):s.status.toUpperCase()} · {issue}</p>:null;
 })}
 </details>
 {missing>0&&<small>{missing} sinyal tetap tampil karena data evaluasinya belum lengkap.</small>}
 </div>;
}
