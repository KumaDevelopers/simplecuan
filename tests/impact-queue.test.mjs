import test from 'node:test';
import assert from 'node:assert/strict';
import {impactQueue} from '../lib/impact-queue.mjs';
test('next high release across pages, tentative times and past releases',()=>{
 const event=(scheduledAt,importance=3)=>({scheduledAt,importance,timePrecision:'exact',actual:null});
 const rows=[...Array(7).fill(event(11,2)),event(9),event(6),event(17),event(13),{...event(8),timePrecision:'tentative'}];
 assert.deepEqual(impactQueue(rows,10000).map(x=>x.scheduledAt),[13,17,8,9,6]);
 assert.deepEqual(impactQueue(rows,14000).map(x=>x.scheduledAt),[17,8,13,9,6]);
 assert.equal(rows[0].importance,2);
 assert.deepEqual(impactQueue([event(12,0)],10000),[]);
});
