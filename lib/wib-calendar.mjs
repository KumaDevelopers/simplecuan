const dayMs = 86_400_000;
const wibOffsetMs = 25_200_000;

export function wibDay(timestamp) {
  return Math.floor((timestamp + wibOffsetMs) / dayMs);
}

export function wibWeekStart(day) {
  // 1 January 1970 was a Thursday. Monday starts the week in WIB.
  const daysSinceMonday = ((day + 3) % 7 + 7) % 7;
  return day - daysSinceMonday;
}

export function wibCalendarRanges(now) {
  const today = wibDay(now);
  const monday = wibWeekStart(today);
  const first = Math.min(monday, today - 1);
  const end = Math.max(monday + 7, today + 2);
  const ranges = [];
  for (let day = first; day < end; day += 3) {
    ranges.push([day * dayMs - wibOffsetMs, Math.min(day + 3, end) * dayMs - wibOffsetMs]);
  }
  return ranges;
}
