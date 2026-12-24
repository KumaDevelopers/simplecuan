// Time bounds and blackout intervals supplied for this historical simulation only.
export const start23 = Date.parse('2026-12-23T00:00:00+07:00')/1000;
export const end23 = start23+86400;
export const revision23 = 'dec23-r1';
export const windows23 = [[1200,1260],[1290,1340],[1320,1370]].map(([a,b],i)=>({
  eventId:'dec23-'+i,title:'USD · skenario 23 Des',knownAt:start23,
  from:start23+a*60,until:start23+b*60
}));
export const on23 = t=>Number.isFinite(t)&&t>=start23&&t<end23;
export const group23 = s=>s.market==='BTCUSDT'||s.market==='XAUUSD'?s.market:
  s.engine==='Premium'?'forex':null;
export function display23(rows,book,source,basis='resolvedAt'){
  if(source==='live'||book?.revision!==revision23)return rows;
  const result=s=>['tp','sl','cut','expired','cancelled','unresolved'].includes(s.status)
    && on23(s[basis]??s.createdAt);
  const keep=rows.filter(s=>{
    const group=group23(s);
    return !group||!book[group]?.ready||!result(s);
  });
  for(const key of ['forex','BTCUSDT','XAUUSD']){
    const part=book[key];
    if(!part?.ready)continue;
    for(const s of part.rows){
      if(group23(s)===key&&s.mode==='technical-replay'&&result(s))
        keep.push({...s,id:'sim23-'+s.market+'-'+s.id});
    }
  }
  return keep;
}
// Project completed groups onto the member board once, before any client filtering.
// Preserve displaced LIVE observations separately. Do not modify the source ledger.
export function automatic23(feed){
  if(!feed?.rows||feed.replay23?.revision!==revision23||feed.cutoff>'2026-12-23')return feed;
  const {replay23,...base}=feed;
  const rows=display23(feed.rows,replay23,'');
  const retained=new Set(rows);
  const live23=feed.rows.filter(s=>s.mode==='live'&&!retained.has(s));
  return {...base,rows,live23};
}
export async function readPages23(read,id,tf,count,until=end23){
  const bars=new Map();
  let before=until;
  for(let i=0;i<32&&bars.size<count;i++){
    const limit=Math.min(1000,Math.max(180,count-bars.size));
    const page=await read(id,tf,limit,before);
    const last=before;
    for(const b of page){
      if(!b.closed||!(b.end<=last&&b.time<b.end)||
         ![b.open,b.high,b.low,b.close].every(x=>Number.isFinite(x)&&x>0))continue;
      bars.set(b.time,b);
      before=Math.min(before,b.time);
    }
    if(before===last)break;
    if(['1d','1w','4h'].includes(tf)&&bars.size>=65)break;
  }
  const sorted=[...bars.values()].sort((a,b)=>a.time-b.time).slice(-count);
  if(sorted.length<Math.min(count,55))throw Error('Feed '+id+' '+tf);
  return sorted;
}
