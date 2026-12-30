import { wibDay } from './wib-calendar.mjs';
export function isFomc(event) {
  return event?.currency === 'USD' && /\b(?:FOMC|Federal Open Market Committee)\b/i.test(event.title ?? '');
}
export function todayHighImpactNews(feed, now = Date.now()) {
  if (feed?.provider !== 'biquote' || !Array.isArray(feed.events)) return [];
  return feed.events.filter(e => /^[A-Z]{3}$/.test(e?.currency??'') && (e.importance === 3 || isFomc(e)) && Number.isFinite(e.scheduledAt) && e.timePrecision === 'exact' &&
    (wibDay(e.scheduledAt * 1000) === wibDay(now) ||
      (isFomc(e) && wibDay(e.scheduledAt * 1000) === wibDay(now) + 1))).sort((a,b) => a.scheduledAt-b.scheduledAt);
}
export const wibInputTime = (seconds) => new Date(seconds * 1000 + 7 * 3600000).toISOString().slice(0,16);
