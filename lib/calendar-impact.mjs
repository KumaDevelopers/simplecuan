// Calendar presentation only. Never infer a provider rating from an event title.
export function providerCalendarImpact(value) {
  if (value === "low") return 1;
  if (value === "medium") return 2;
  if (value === "high") return 3;
  return 0;
}
export function calendarImpactLevel(value) {
  return value === 1 || value === 2 || value === 3 ? value : 0;
}
export function calendarImpactPresentation(value) {
  switch (calendarImpactLevel(value)) {
    case 1: return { label: "Rendah", background: "#6B7280" };
    case 2: return { label: "Sedang", background: "#C2410C" };
    case 3: return { label: "Tinggi", background: "#DC2626" };
    default: return { label: "-", background: null };
  }
}
