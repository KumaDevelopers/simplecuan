import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { NextRequest } from "next/server";
import { memberDenied } from "../../../server/member-auth";

export async function GET(request: NextRequest) {
  const denied = await memberDenied(request);
  if (denied) return denied;
  const name = request.nextUrl.searchParams.get("file") || "";
  if (!/^(BTC|ETH|SOL|BNB|XRP)USDT-(5m|15m|1h|4h|1d)\.json$/.test(name)) return new Response(null, { status: 404 });
  try {
    const payload = await readFile(join(process.cwd(), "server/snapshots", name));
    return new Response(new Uint8Array(payload), {
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
