// Only information available at the decision close. Never inspect trade outcomes.
export function btcSetupIssue(s){
 if(s.market!=='BTCUSDT'||!['5m','15m','30m'].includes(s.timeframe))return null;
 const regime=s.cryptoRegime;
 if(!regime||!(s.atr>0))return null;
 const d=s.side==='buy'?1:-1;
 const higher=(s.htf??[]).filter(x=>x.closedAt<=s.sourceClosedAt);
 const votes=higher.filter(x=>x.trend===d).length;
 const conflict=higher.some(x=>x.trend===-d);
 if(regime.volRatio<.8&&(conflict||regime.efficiency<.2))
   return 'BTC: volume lemah disertai tren berlawanan atau pergerakan tidak terarah.';
 if(regime.efficiency>.9&&d*regime.slope>1&&regime.volRatio>2)
   return 'BTC: impuls ekstrem dengan lonjakan volume. Tunggu struktur baru.';
 if(Math.abs(s.entry-s.sl)>2.5*s.atr&&votes<2)
   return 'BTC: risiko di atas 2,5 ATR memerlukan dua tren timeframe atas searah.';
 if(s.timeframe==='5m'&&Math.abs(regime.slope)>1)return 'BTC: tunggu koreksi setelah akselerasi M5.';
 if(s.timeframe==="30m" &&regime.state==="trend"&&higher.some(x=>x.timeframe==="4h"&&x.trend===0&&x.efficiency<.1))return "BTC: tren M30 belum dikonfirmasi, H4 masih dalam rentang sempit.";
 // A neutral higher timeframe provides no confirmation for a choppy entry.
 if(votes===0&&(regime.efficiency<.35||regime.volRatio<1||conflict))
   return 'BTC: momentum lemah tanpa konfirmasi timeframe atas.';
 if(regime.efficiency<.2&&regime.volRatio<1)
   return 'BTC: konsolidasi dengan volume di bawah median.';
 if(higher.some(x=>x.timeframe==='1h'&&x.trend===-d&&x.structureSide===-d))
   return 'BTC: arah dan struktur H1 berlawanan.';
 return null;
}
