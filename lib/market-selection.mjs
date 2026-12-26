// Only inputs known at proposal time. Relative fees use native price units.
const crypto={
 BTCUSDT:[.65,3.3,.48],ETHUSDT:[.8,3,.42],BNBUSDT:[.8,3,.4],
 SOLUSDT:[.9,2.8,.4],XRPUSDT:[.9,2.8,.4],ADAUSDT:[1,2.6,.38],DOGEUSDT:[1,2.6,.38]
};
export function selectionIssue(s){
 const dir=s.side==='buy'?1:-1;
 const profile=crypto[s.market];
 if(!profile&&s.market!=='XAUUSD')return;
 const cost=s.costs.spread+s.costs.commission+s.costs.slippage;
 const risk=Math.abs(s.entry-s.sl),reward=dir*(s.tp-s.entry);
 if(!(risk>0&&reward>cost&&s.atr>0))return 'Harga atau biaya tidak valid';
 if(s.market==='XAUUSD'){
  if(risk>({ '5m':8,'15m':12,'30m':15,'1h':20,'4h':35,'1d':60,'1w':100}[s.timeframe]??35))return 'Gold: stop melebihi anggaran risiko timeframe';
  if(s.timeframe==='5m'&&risk>3*s.atr&&s.score<95)return 'Gold M5: stop terlalu jauh dari struktur';
  return;
 }
 const [minVolume,maxRisk,maxFee]=profile,r=s.cryptoRegime;
 const flexible=['BTCUSDT','ETHUSDT','SOLUSDT'].includes(s.market);
 const votes=(s.htf??[]).map(h=>h.trend*dir);
 if(cost>risk*maxFee||reward-cost<risk+cost)return 'Ruang target bersih terlalu kecil';
 if(!r||r.shock||r.volRatio<minVolume*(flexible ? .85 : 1)||r.volRatio>3)return 'Volume di luar rentang pair';
 if(risk>(maxRisk+(flexible ? .5 : 0))*s.atr)return 'Jarak stop melebihi batas ATR pair';
 if(votes.filter(x=>x===1).length<Math.min(flexible?1:2,votes.length)||(!flexible&&votes.reduce((a,x)=>a+(x||0),0)<0))return 'Tren timeframe tinggi belum searah';
}
export function fxIssue(s,frames){
 const bars=frames['1h']??[],h4=frames['4h']??[],dir=s.side==='buy'?1:-1;
 const last=bars.at(-1);
 if(!last||!(s.atr>0))return 'Data momentum belum lengkap';
 const jpy=s.market.endsWith('JPY'),cross=!s.market.includes('USD');
 const body=(last.close-last.open)*dir/s.atr;
 if(body<(cross ? .30 : jpy ? .25 : .2))return 'Momentum H1 kurang';
 if(h4.length<4)return 'Menunggu konfirmasi H4';
 if(dir*(h4.at(-1).close-h4.at(-4).close)<(cross?0:-.35*s.atr))return 'Tren H4 berlawanan';
}

// Reduce extra restrictions only after a positive month with enough closed trades.
// Never use positions which were unresolved at the decision timestamp.
export function belowTarget(rows,at){
 const month=t=>new Date((t+25200)*1000).toISOString().slice(0,7);
 const key=month(at),seen=new Set();
 let count=0,wins=0,net=0;
 for(const s of rows){
  if(!Number.isFinite(s.resolvedAt)||s.resolvedAt>=at||month(s.resolvedAt)!==key||
   !['tp','sl','cut'].includes(s.status)||!Number.isFinite(s.pips)||seen.has(s.id))continue;
  seen.add(s.id);count++;net+=s.pips;if(s.pips>0)wins++;
 }
 return count<8||wins/count<.65||net<=0;
}
