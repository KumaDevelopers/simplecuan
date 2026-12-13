import type { NextRequest } from "next/server";
import { marketQuote } from "../../../lib/public-market.mjs";

const instruments = new Set(["XAUUSD","EURUSD","GBPUSD","AUDUSD","NZDUSD","USDJPY","USDCAD","USDCHF","EURJPY"]);

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get("symbol") ?? "";
  if (!instruments.has(symbol)) return Response.json({ error: "Instrumen tidak tersedia." }, { status: 400 });
  try {
    const quote = await marketQuote(symbol, (url, init) => fetch(url, { ...init, next: { revalidate: 5 } }));
    return Response.json(quote);
  } catch {
    return Response.json({ error: "Harga pasar belum tersedia. Kamu bisa mengisi entry manual." }, { status: 503 });
  }
}
