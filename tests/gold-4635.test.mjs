import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBookDirections} from '../server/golden-shared.mjs';
import {visibleGoldenSignals} from '../lib/golden-display.mjs';
for(const market of ['XAUUSD','BTCUSDT']){
 test(market+' active SIM beats opposite pending LIVE without closing an active LIVE',()=>{
   const at=1797399900;
   const common={market,timeframe:'5m',createdAt:at,lastEvaluatedAt:at,score:100,id:'sell',side:'sell',status:'pending',validFrom:at+300};
   const live={signals:[common],mode:'live'};
   const buy={...common,id:'buy',score:94,timeframe:'15m',side:'buy',status:'active',filledAt:at,fillObservedAt:at};
   const replay={signals:[buy],mode:'technical-replay'};
   resolveBookDirections(live,replay,{},at);
   assert.equal(live.signals[0].status,'cancelled');
   assert.equal(live.signals[0].conflictExit.signalId,buy.id);
   assert.deepEqual(visibleGoldenSignals(replay.signals,at),[buy]);
   const filled={...common,status:'active',filledAt:at,fillObservedAt:at};
   live.signals=[filled];
   resolveBookDirections(live,replay,{},at);
   assert.deepEqual(live.signals,[filled]);
 });
}
