import {frames as seconds} from '../lib/instruments.mjs';
import {createHash} from 'node:crypto';
import {goldenStrategyVersion} from '../lib/golden-engine.mjs';

// Cache only the technical book, before reconciling it against LIVE exposure.
// The same DB checkpoint works across cold starts and multiple instances.
export function btcReplayKey(input){
 const at=input.asOf;
 const hash=createHash('sha256');
 hash.update(JSON.stringify(['btc-cache-1',goldenStrategyVersion('BTCUSDT'),Math.floor(at/300),
   input.options,input.costs.rateModel??input.costs]));
 for(const [tf,rows] of Object.entries(input.frames)){
   const closed=rows.filter(b=>b.closed===true&&b.end<=at);
   if(!closed.length || closed.some(b=>!Number.isFinite(b.end)||b.end%300!==0))return null;
   hash.update(JSON.stringify([tf,input.frameAvailability[tf].available,closed]));
 }
 return hash.digest('hex');
}
export function restoreBtcReplay(prior,key,input){
 const old=prior?.replayReport, at=input.asOf;
 if(!key||key!==prior?.btcMemo?.key||!old||at<old.evaluatedAt||old.version!==goldenStrategyVersion('BTCUSDT'))return null;
 const signals=prior.btcMemo.signals??old.signals;
 if(signals.some(s=>s.resolvedAt===old.evaluatedAt||s.directionHeld))return null;
 const coverage={};
 for(const [tf,c] of Object.entries(old.coverage)){
   if(c.status==='ready'&&at-c.lastClosedAt>seconds[tf])return null;
   coverage[tf]={...c,checkedAt:input.frameAvailability[tf].checkedAt};
 }
 return {...old,signals,metrics:prior.btcMemo.metrics??old.metrics,coverage,evaluatedAt:at,
   fundamental:{...old.fundamental,knownAt:at},daily:{...(prior.btcMemo.daily??old.daily),coverage,asOf:at}};
}
