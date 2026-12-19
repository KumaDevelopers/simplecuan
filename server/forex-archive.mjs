import archive from './premium-dec-replay.json' with {type:'json'};
import {midnight,detailStart} from '../lib/market-history.mjs';
const start=midnight('2026-12-11'),end=midnight('2026-12-19');
const markets=new Set(archive.map(s=>s.market));
// Read-only overlay for authenticated responses, including old worker snapshots.
export function withForexArchive(feed,now=Math.floor(Date.now()/1000)){
 if(!feed?.rows||now<end)return feed;
 const cutoff=midnight(feed.cutoff||detailStart(now));
 const sim=archive.filter(s=>s.resolvedAt>=cutoff&&s.resolvedAt<=now);
 if(!sim.length)return feed;
 const rows=feed.rows.filter(s=>!(markets.has(s.market)&&s.mode==='technical-replay'&&s.createdAt>=start&&s.createdAt<end));
 return {...feed,rows:[...rows,...sim],forexArchive:{count:sim.length,pairs:new Set(sim.map(s=>s.market)).size}};
}
