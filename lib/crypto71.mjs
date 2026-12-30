// Inputs are from the current market's closed candles at the decision time.
export function cryptoIssue71(s,bars){
 const r=s.cryptoRegime,t=s.timeframe,d=s.side==='buy'?1:-1;
 if(['5m','15m'].includes(t)&&s.createdAt-s.sourceClosedAt>=300)return 'Kripto: setup intraday terlambat satu candle M5';
 if(t!=='30m'&&!s.reverseAtActivation){
  const b=bars.findLast(x=>x.closed&&x.end<=s.createdAt);
  if(b&&s.createdAt-b.end<300&&b.end>s.sourceClosedAt&&d*(b.close-s.entry)<=0)return 'Kripto: harga melewati limit sebelum publikasi';
 }
 if(s.market==='BTCUSDT'&&['1h','30m'].includes(t))return 'BTC: M30 dan H1 hanya untuk konfirmasi';
 const higher=(s.htf??[]).filter(h=>h.closedAt<=s.sourceClosedAt);
 if(s.market==='ADAUSDT'&&higher.some(h=>h.trend===-d))return 'ADA: arah timeframe atas berlawanan';
 if(!r)return;
 switch(s.market){
 case 'BTCUSDT':
  if(r.state==='range'&&r.volRatio<.8||r.efficiency>=.5||higher.some(h=>h.trend===-d)||t==='15m'&&r.volRatio<1.25&&higher.at(-1)?.trend!==d)return 'BTC: tunggu koreksi atau konfirmasi volume dan tren';
  break;
 case 'ETHUSDT':
  if(r.efficiency<.4||r.state==='range')return 'ETH: tren belum cukup terarah';
  break;
 case 'SOLUSDT':
  if(r.efficiency>=.6)return 'SOL: hindari mengejar impuls yang sudah terlalu jauh';
  break;
 case 'ADAUSDT':
  if(t==='5m'||t==='15m'&&r.volRatio<1.3||r.volScale<.8||r.volRatio>=2)return 'ADA: periksa volatilitas dan volume sebelum retest';
  break;
 case 'XRPUSDT':
  if(r.efficiency>=.25&&r.efficiency<.5||r.volRatio>2||r.efficiency>.6)return 'XRP: tunggu konsolidasi atau tren terkonfirmasi tanpa lonjakan volume';
 }
}
// The new stop is evaluated from the NEXT bar, including adverse gaps.
export function protect71(s,b,stop){
 if(!s.r7||!['5m','15m'].includes(s.timeframe)&&s.market==='BTCUSDT')return;
 const arm=s.market==='BTCUSDT'?.4:s.market==='ADAUSDT'?.3:null;
 if(!arm||!Number.isFinite(s.fillObservedAt)||b.time<s.fillObservedAt||!b.closed||b.end-b.time!==300)return;
 const d=s.side==='buy'?1:-1,target=d*(s.tp-s.entry);
 if(!(target>0&&s.tick>0&&s.riskWithCosts>0&&d*(b.close-s.entry)>=arm*target))return;
 const fee=s.costs.commission+s.costs.spread+s.costs.slippage;
 const price=+(d*Math.ceil((d*s.entry+fee+.12*s.riskWithCosts)/s.tick)*s.tick).toFixed(8);
 if(!(d*(price-stop)>=s.tick*.5&&d*(b.close-price)>=s.tick*.5&&d*(s.tp-price)>0))return;
 return {...s,nonGoldProtection:true,trailingStop:{price,from:b.end,updatedAt:b.end,phase:'lock-71'}};
}
