import {cryptoPair} from "./crypto-units.mjs";
// Apply only at proposal creation, never when loading the live ledger.
export function reverseBtcM30(s){
 if(!cryptoPair(s.market)||s.timeframe!=='30m'||s.status!=='pending'||s.btcM30Reverse)return s;
 const mirror=p=>Number((2*s.entry-p).toFixed(8));
 const side=s.side==='buy'?'sell':'buy';
 const tp=mirror(s.tp),sl=mirror(s.sl);
 if(!(tp>0&&sl>0))throw RangeError('BTC M30 price');
 return {...s,side,sl,tp,orderType:'stop',trigger:s.entry,btcM30Reverse:true,
  id:s.id.replace(':'+s.side+':',':'+side+':'),
  sourcePlan:{side:s.side,sl:s.sl,tp:s.tp},
  limitOffset:s.limitOffset?{...s.limitOffset,baseTP:tp,baseSL:sl,shiftedTarget:tp}:undefined,
  targetBasis:'BTC M30 reverse • jarak TP dan SL dicerminkan dari entry.',
  reasons:['BTC M30 reverse: '+s.side.toUpperCase()+' → '+side.toUpperCase()+' STOP.']};
}
