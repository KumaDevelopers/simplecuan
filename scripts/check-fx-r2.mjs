import {aggregateBars} from '../lib/instruments.mjs';
import {replayCandidates,selectReplay} from '../server/premium-history.mjs';
import {totals} from '../lib/market-policy.mjs';
import data from '../server/fx22-m15.json' with {type:'json'};
for(const start of [Infinity,0]){
 const candidates=Object.entries(data).flatMap(([id,a])=>{
 const bars=a.map(([time,open,high,low,close])=>({time,end:time+900,closed:true,open,high,low,close}));
 return replayCandidates(id,{'15m':bars,'1d':[],'4h':aggregateBars(bars,'4h')},0,Infinity,[],start).candidates;
 });
 console.log(start,candidates.length,totals(selectReplay(candidates)))
}
