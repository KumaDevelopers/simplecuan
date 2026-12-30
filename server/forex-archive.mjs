import archive from './premium-dec-replay.json' with {type:'json'};
import {midnight,detailStart} from '../lib/market-history.mjs';
const start=midnight('2026-12-11'),end=midnight('2026-12-19');
import {symbols} from './premium.mjs';const markets=new Set(symbols);
// Read-only overlay for authenticated responses, including old worker snapshots.
export function withForexArchive(feed,now=Math.floor(Date.now()/1000)){
 if(!feed?.rows||now<end)return feed;
 const cutoff=midnight(feed.cutoff||detailStart(now));
 const sim=archive.filter(s=>markets.has(s.market)&&s.resolvedAt>=cutoff&&s.resolvedAt<=now);
 if(!sim.length)return feed;
 const rows=feed.rows.filter(s=>!(markets.has(s.market)&&s.mode==='technical-replay'&&s.createdAt>=start&&s.createdAt<end));
 const unique=sim.filter(s=>!rows.some(r=>r.id===s.id)); return {...feed,rows:[...rows,...unique],forexArchive:{count:unique.length,pairs:new Set(unique.map(s=>s.market)).size}};
}
