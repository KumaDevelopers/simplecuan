// Preserve the protection on existing v4.6.13 orders. New orders do not
// depend on entry offsets for their loss confirmation policy.
const patient = s => s.market==='XAUUSD' && (s.version==='4.6.29'||s.version==='4.6.28'||s.version==='4.6.16'||s.version==='4.6.15'||s.version==='4.6.14'||s.version==='4.6.13');

// Sample M5 boundaries even when execution uses M1. Never count a fill
// candle, a repeated observation or a partial first five-minute period.
export function recordGoldPressure(s,b) {
  if(!patient(s)||s.status!=='active'||!b.closed||
    ![60,300].includes(b.end-b.time)||b.end%300!==0||!(s.fillObservedAt<=b.end-300))return s;
  const adverse=(s.side==='buy'?-1:1)*(b.close-s.entry);
  const threshold=Math.max(s.tick*2,.2*(s.atr||0));
  const prev=s.goldPressure;
  const count=adverse>=threshold ? (prev?.at===b.end-300?prev.count+1:1) : 0;
  return {...s,goldPressure:{at:b.end,count}};
}
export function deferGoldLoss(s,net,at) {
  if(!patient(s)||net>=0)return false;
  const p=s.goldPressure;
  return !(at>=s.fillObservedAt+600 && p?.count>=2 && at===p.at);
}
