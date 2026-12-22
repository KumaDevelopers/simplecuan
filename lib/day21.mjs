import {performance} from './market-policy.mjs';
import {goldenRealizedAmount} from './golden-result-label.mjs';
import {totals} from './market-policy.mjs';
export const start21=Date.parse('2026-12-21T00:00:00+07:00')/1000,end21=start21+86400;
export const version21=id=>id==='BTCUSDT'?'4.6.57':'4.6.64';
export const symbols21=['BTCUSDT','XAUUSD'];
const within=t=>t>=start21&&t<end21;
export const eligible21=s=>symbols21.includes(s.market)&&s.mode==='technical-replay'&&within(s.createdAt)&&
 ['tp','sl','cut','expired','cancelled','unresolved'].includes(s.status)&&within(s.resolvedAt??s.createdAt);
export function replace21(rows,updates,symbol){
 if(!Array.isArray(updates)||!symbols21.includes(symbol)||updates.some(s=>s.market!==symbol||s.version!==version21(symbol)||!eligible21(s)))return rows;
 const rest=rows.filter(s=>s.market!==symbol||!eligible21(s));
 const ids=new Set(rest.map(s=>s.id));
 for(const s of updates){
  if(s.market!==symbol||!eligible21(s)||s.version!==version21(symbol)||ids.has(s.id))continue;
  rest.push(s);ids.add(s.id);
 }
 return rest;
}
export function board21(feed,book){
 if(!feed?.rows||!book||feed.cutoff>'2026-12-21')return feed;
 const gates={...feed.gates};
 let rows=feed.rows;
 for(const symbol of symbols21){
  rows=replace21(rows,book[symbol],symbol);
  gates[symbol]=performance(rows.filter(s=>s.market===symbol),feed.at);
 }
 return {...feed,rows,gates,adjusted21:true,adjusted21Pairs:symbols21.filter(id=>Array.isArray(book[id]))};
}
export function chartTotals(rows,market){
 const priced=rows.map(s=>({...s,pips:goldenRealizedAmount(s,market)?.value}));
 return {...totals(priced),wins:priced.filter(s=>['cut','tp','sl'].includes(s.status)&&s.pips>0).length};
}
