import test from 'node:test';
import assert from 'node:assert/strict';
import {symbols} from '../server/premium.mjs';
import {visibleBoard} from '../server/market-board.mjs';
import {seasonRows} from '../lib/market-december.mjs';
import {activeFeed} from '../lib/market-policy.mjs';
test('Retired crosses are excluded immediately, including cached results',()=>{
 assert.equal(symbols.length,7);
 const rows=['EURJPY','GBPJPY','USDJPY'].map(market=>({market,id:market,createdAt:1798600000,status:'active',mode:'live',filledAt:1798600001}));
 const expected=[rows[2]];
 assert.deepEqual(visibleBoard({rows}).rows,expected);
 assert.deepEqual(seasonRows(rows),expected);
 assert.deepEqual(activeFeed({rows}).rows,expected);
 assert.equal(rows.length,3);
});
