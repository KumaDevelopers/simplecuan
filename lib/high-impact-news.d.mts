/** Normalized calendar event returned by the Biquote market adapter. */
export type HighImpactNewsEvent = {
  id: string;
  title: string;
  currency: string;
  scheduledAt: number;
  importance: number;
  timePrecision: string;
  sourceUrl?: string | null;
  actual?: string | null;
  forecast?: string | null;
  previous?: string | null;
};

export function isFomc(event?: {currency:string; title:string}): boolean;
/** Also includes exact USD FOMC events through tomorrow WIB. */
export function todayHighImpactNews(
  feed: { provider?: string; events?: (HighImpactNewsEvent | null)[] } | null | undefined,
  now?: number,
): HighImpactNewsEvent[];

/** Converts epoch seconds to a WIB datetime-local input value. */
export function wibInputTime(seconds: number): string;
