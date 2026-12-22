import {done,performance} from './market-policy.mjs';
const dec22=Date.parse('2026-12-22T00:00:00+07:00')/1000;
export function reviewVersion(s){
 if(s.mode!=='live'||!done(s)||!Number.isFinite(s.createdAt)||s.createdAt>=dec22+86400)return null;
 if(s.market==='BTCUSDT'&&s.createdAt>=dec22-86400)return '4.6.57';
 if(s.market==='XAUUSD'&&s.createdAt>=dec22)return '4.6.46';
 return null;
}
// Presentation only. Never pass these rows to the order ledger or public distribution.
export function reviewedLive(rows,book){
 if(!book)return rows;
 return rows.map(s=>{
  const v=reviewVersion(s),r=book[s.id];
  if(!v||!r||r.version!==v||r.originalAt!==s.resolvedAt||r.originalVersion!==s.version)return s;
  const {originalAt,originalVersion,...result}=r;
  return {...s,...result,liveReview:{version:s.version,status:s.status,exit:s.exit,resolvedAt:s.resolvedAt,pips:r.originalPips},
   afterTP:s.resolvedAt===r.resolvedAt&&s.exit===r.exit?s.afterTP:null,trailingStop:r.trailingStop??undefined,
   conflictExit:r.conflictExit,structureExit:r.structureExit,sessionExit:r.sessionExit,nearTargetExit:r.nearTargetExit,trailingExit:r.trailingExit};
 });
}
export function reviewBoard(feed){
 if(!feed?.liveReviews)return feed;
 const rows=reviewedLive(feed.rows,feed.liveReviews),gates={...feed.gates};
 for(const id of ['BTCUSDT','XAUUSD'])gates[id]=performance(rows.filter(s=>s.market===id),feed.at);
 return {...feed,rows,gates};
}
