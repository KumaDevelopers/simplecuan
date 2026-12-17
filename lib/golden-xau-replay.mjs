/** Gold source OHLC is only a historical approximation before fine coverage.
 * Once M5 begins, no overlapping source wick may establish a virtual fill.
 * A gap in M5 remains a gap; the execution state machine handles uncertainty. */
export function goldFineReplayPath(source, fine) {
  if (!fine.length) return source;
  const first = fine[0].time;
  return [...source.filter(b=>b.end<=first), ...fine];
}

// M1 can stop mid-session. Retain each whole M5 candle with no minute
// coverage. A partially observed interval stays partial, never double-counted.
export function goldMinuteReplayPath(fives,minutes) {
  if (!minutes.length) return fives;
  const occupied = new Set(minutes.map(b=>Math.floor(b.time/300)));
  return [...minutes,...fives.filter(b=>b.time%300===0 && b.end-b.time===300 &&
    !occupied.has(b.time/300))].sort((a,b)=>a.time-b.time);
}
