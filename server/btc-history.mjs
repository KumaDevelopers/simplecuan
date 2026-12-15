// The live scan keeps its 400 bars. Expand only the technical replay.
// Reuse immutable closed Binance bars while this worker stays warm.
export const btcDepth={'5m':2200,'15m':800};
export function btcHistoryLoader(){
 const cache=new Map();
 return async function extend(tf,latest,load){
  const target=btcDepth[tf],period=tf==='5m'?300:900;
  if(!target || !latest.length)return latest;
  const rows=new Map(latest.map(b=>[b.time,b]));
  let before=Math.min(...rows.keys());
  const cached=cache.get(tf);
  while(rows.size<target && cached?.has(before-period)){
   before-=period;
   rows.set(before,cached.get(before));
  }
  for(let i=0;i<3 && rows.size<target;i++){
   const page=await load('BTCUSDT',tf,Math.min(1000,Math.max(10,target-rows.size)),before).catch(()=>[]);
   const end=before;
   for(const b of page){
    if(b.closed===true && b.time>0 && b.end-b.time===period && b.end<=end){
     rows.set(b.time,b);
     before=Math.min(before,b.time);
    }
   }
   if(before===end)break;
  }
  const result=[...rows.values()].sort((a,b)=>a.time-b.time).slice(-target);
  cache.set(tf,new Map(result.filter(b=>b.closed).map(b=>[b.time,b])));
  return result;
 };
}
export const extendBtcHistory=btcHistoryLoader();
