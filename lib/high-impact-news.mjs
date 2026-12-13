import { wibDay } from './wib-calendar.mjs';
export function todayHighImpactUsd(feed, now = Date.now()) {
  if (feed?.provider !== 'biquote' || !Array.isArray(feed.events)) return [];
  return feed.events.filter(e => e?.currency === 'USD' && e.importance === 3 && Number.isFinite(e.scheduledAt) && e.timePrecision === 'exact' && wibDay(e.scheduledAt * 1000) === wibDay(now)).sort((a,b) => a.scheduledAt-b.scheduledAt);
}
export const wibInputTime = (seconds) => new Date(seconds * 1000 + 7 * 3600000).toISOString().slice(0,16);
