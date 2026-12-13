import { economicCalendar, BLS_SOURCE } from "../../../lib/public-market.mjs";
import { parseBlsCalendar } from "../../../lib/fundamentals.mjs";

export async function GET() {
  const now = Date.now();
  try {
    return Response.json(await economicCalendar((url, init) => fetch(url, { ...init, next: { revalidate: 120 } }), now));
  } catch {
    try {
      const response = await fetch("https://www.bls.gov/schedule/news_release/bls.ics", {
        signal: AbortSignal.timeout(5000), next: { revalidate: 900 },
      });
      if (!response.ok) throw Error();
      const body = await response.text();
      if (!body.includes("BEGIN:VCALENDAR")) throw Error();
      const events = parseBlsCalendar(body, Math.floor(now / 1000)).map(event => ({ ...event, importance: 0 }));
      if (!events.length) throw Error();
      return Response.json({
        events, provider: "U.S. Bureau of Labor Statistics", sourceUrl: BLS_SOURCE,
        scope: "USD · jadwal resmi BLS", observedAt: now,
      });
    } catch {
      return Response.json({ error: "Sumber kalender sedang tidak tersedia." }, { status: 503 });
    }
  }
}
