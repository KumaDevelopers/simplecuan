// Presentation-only formatting; upstream feed identifiers remain unchanged.
export const isBiquote = (value?: string | null) => /biquote/i.test(value ?? "");
export const displayFeed = (value?: string | null) => (value ?? "").replace(/biquote(?:\s+MT5)?/gi, "data pasar");
