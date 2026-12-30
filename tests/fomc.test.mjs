import test from 'node:test';
import assert from 'node:assert/strict';
import {todayHighImpactNews,wibInputTime} from '../lib/high-impact-news.mjs';
test('Only FOMC crosses the WIB year boundary in the admin calendar',()=>{
  const now=Date.parse('2026-12-31T23:50:00+07:00');
  const event={title:'FOMC Meeting Minutes',currency:'USD',importance:3,timePrecision:'exact',scheduledAt:now/1000+1200};
  const events=[event,{...event,title:'CPI'},{...event,timePrecision:'tentative'},{...event,scheduledAt:event.scheduledAt+86400}];
  assert.deepEqual(todayHighImpactNews({provider:'biquote',events},now),[event]);
  assert.equal(wibInputTime(event.scheduledAt-1800),'2026-12-31T23:40');
  assert.equal(wibInputTime(event.scheduledAt),'2027-01-01T00:10');
});
