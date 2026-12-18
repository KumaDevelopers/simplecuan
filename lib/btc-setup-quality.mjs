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
 return null;
}
