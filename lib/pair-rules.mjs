// Per-pair entry rules for ETH, SOL and XRP. Selected in-sample from short
// Nov and Dec 2026 replays: not proof of future results.
// protect:false holds each position to its original TP or SL (no trailing or
// virtual cut loss). Applies to new proposals only; settled history is kept.
export const pairRulesFrom=Date.parse('2026-12-26T09:00:00+07:00')/1000;
const dir=s=>s.side==='buy'?1:-1;
export const pairRules=Object.freeze({
 ETHUSDT:{reverse:false,targetScale:.8,protect:false,
  issue:s=>!['15m','30m','1h'].includes(s.timeframe)?'ETH: hanya M15, M30 dan H1':
   s.htf?.[0]?.trend!==dir(s)?'ETH: tren timeframe konfirmasi pertama belum searah':undefined},
 SOLUSDT:{protect:false,issue:s=>!(s.cryptoRegime?.volRatio>=1.3)?'SOL: volume di bawah 1,3x median':
   !(s.cryptoRegime?.efficiency>=.25)?'SOL: gerak harga belum efisien':undefined},
 XRPUSDT:{targetScale:.8,protect:false,issue:s=>s.timeframe==='5m'?'XRP: entry mulai M15':
   !(s.cryptoRegime?.volRatio>=1.3)?'XRP: volume di bawah 1,3x median':
   (s.htf??[]).some(h=>h.trend===-dir(s))?'XRP: tren timeframe tinggi berlawanan':undefined},
});
// Move the target and keep the published net reward figures consistent.
export function scaleTarget(s,scale,precision){
 const tp=Number((s.entry+(s.tp-s.entry)*scale).toFixed(precision));
 const netRR=Number(((Math.abs(tp-s.entry)-s.costs.spread-s.costs.commission)/s.riskWithCosts).toFixed(8));
 return {tp,netRR,targetBasis:'Target '+scale+'x jarak TP dasar.',
  limitOffset:s.limitOffset?{...s.limitOffset,baseTP:tp,shiftedTarget:tp}:s.limitOffset};
}
