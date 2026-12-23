// Regression check for the user-supplied 23 Dec 2026 10:30 WIB diagnostic.
import {calculate} from '../server/golden-shared.mjs';
import {compact} from '../server/market-board.mjs';
import {combinedRows} from '../lib/golden-combined.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(d.replay.asOf,1797996613);
let prior={report:{signals:d.signals},replayReport:{...d.replay,evaluatedAt:d.replay.asOf},btcMemo:{key:'old'},btcReview:d.btcReview};
const wanted=d.replay.signals.find(s=>s.entry===47143.6&&s.timeframe==='30m');
const removed=d.replay.signals.find(s=>s.entry===47780.31&&s.timeframe==='15m');
for(let i=0;i<3;i++){
 const r=calculate('BTCUSDT',prior,d.frames,null,null,d.replay.asOf+i);
 for(const rows of [r.replayReport.signals,compact(r).rows,combinedRows({...r,signals:r.report.signals})]){
  assert.ok(!rows.some(x=>x.id===removed.id));
  const matches=rows.filter(x=>x.id===wanted.id);
  assert.equal(matches.length,1);
  for(const key of ['side','entry','sl','tp','status','mode','filledAt'])assert.equal(matches[0][key],wanted[key]);
 }
 assert.ok(r.replayReport.signals.some(x=>x.timeframe==='15m'));
 assert.ok(r.replayReport.signals.some(x=>x.entry===45632.4&&x.status==='cut'&&x.r>0));
 for(const s of d.signals.filter(x=>['sl','cut','tp','cancelled'].includes(x.status))){
  const updated=r.report.signals.find(x=>x.id===s.id);
  assert.equal(updated?.status,s.status);
  assert.equal(updated?.resolvedAt,s.resolvedAt);
 }
 console.log('Chart, Signal Market, SIM, LIVE OK',i+1);
 prior=JSON.parse(JSON.stringify(r));
}
