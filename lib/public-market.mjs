import { wibCalendarRanges } from "./wib-calendar.mjs";
import { providerCalendarImpact } from "./calendar-impact.mjs";

export const BIQUOTE_API = "https://biquote.io";
export const CALENDAR_SOURCE = "https://api.biquote.io/guides/economic-calendar-api.html";
export const BLS_SOURCE = "https://www.bls.gov/schedule/";
const quoteCurrencies = {
  XAUUSD: "USD", EURUSD: "USD", GBPUSD: "USD", AUDUSD: "USD", NZDUSD: "USD",
  USDJPY: "JPY", USDCAD: "CAD", USDCHF: "CHF", EURJPY: "JPY",
};

export function parseQuote(tick, symbol, now = Date.now()) {
  const currency = quoteCurrencies[symbol];
  const observedAt = Date.parse(tick?.timestamp);
  const price = Number(tick?.mid);
  if (!currency || !Number.isFinite(price) || price <= 0 || !Number.isFinite(observedAt) || observedAt > now + 60_000) {
    throw new Error("Harga pasar belum tersedia.");
  }
  return {
    price, currency, observedAt, source: "biquote",
    closed: tick.marketState === "closed",
    stale: tick.stale === true || now - observedAt > 300_000,
  };
}

export async function marketQuote(symbol, fetchImpl = fetch) {
  if (!Object.hasOwn(quoteCurrencies, symbol)) throw Error("Instrumen tidak tersedia.");
  const response = await fetchImpl(`${BIQUOTE_API}/api/${symbol}`, {
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw Error("Harga pasar belum tersedia.");
  return parseQuote(await response.json(), symbol);
}

const suffixes = { thousands: "K", millions: "M", billions: "B", trillions: "T" };
function reading(value, row) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return String(value) + (row.unit === "percent" ? "%" : suffixes[row.multiplier] ?? "");
}
function sourceLink(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
export function toCalendarEvent(row, now = Date.now()) {
  if (!row || typeof row.name !== "string" || !row.name.trim() || !/^[A-Z]{3}$/.test(row.currency ?? "")) return null;
  const time = Date.parse(row.time);
  if (!Number.isFinite(time)) return null;
  const impact = providerCalendarImpact(row.importance);
  return {
    id: typeof row.id === "string" ? row.id : row.currency + ":" + time + ":" + row.name,
    title: row.name, currency: row.currency, scheduledAt: time / 1000,
    importance: impact, timePrecision: row.timeMode, sourceUrl: sourceLink(row.sourceUrl),
    forecast: reading(row.forecast, row), previous: reading(row.revisedPrevious ?? row.previous, row),
    actual: time <= now ? reading(row.actual, row) : null,
  };
}

export async function economicCalendar(fetchImpl = fetch, now = Date.now()) {
  // Keep each request small and include every day covered by the WIB filters.
  const parts = await Promise.all(wibCalendarRanges(now).map(async ([lower, upper]) => {
    const params = new URLSearchParams({
      from: new Date(lower).toISOString(), to: new Date(upper - 1).toISOString(),
      countries: "US,GB,EU,JP,CA,AU,NZ,CH", limit: "500",
    });
    const result = await fetchImpl(BIQUOTE_API + "/api/calendar?" + params, { signal: AbortSignal.timeout(6500) });
    if (!result.ok) throw Error("Penyedia kalender belum merespons.");
    const rows = await result.json();
    if (!Array.isArray(rows) || rows.length >= 500) throw Error("Rentang kalender belum lengkap.");
    return rows.map(row => toCalendarEvent(row, now)).filter(event =>
      event && event.scheduledAt * 1000 >= lower && event.scheduledAt * 1000 < upper);
  }));
  const events = [...new Map(parts.flat().map(event => [event.id, event])).values()].sort((a, b) => a.scheduledAt - b.scheduledAt);
  return { events, provider: "biquote", sourceUrl: CALENDAR_SOURCE, scope: "8 wilayah ekonomi", observedAt: now };
}
