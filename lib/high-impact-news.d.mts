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

/** Only exact-time, high-impact USD events scheduled for the current WIB day. */
export function todayHighImpactUsd(
  feed: { provider?: string; events?: (HighImpactNewsEvent | null)[] } | null | undefined,
  now?: number,
): HighImpactNewsEvent[];

/** Converts epoch seconds to a WIB datetime-local input value. */
export function wibInputTime(seconds: number): string;
