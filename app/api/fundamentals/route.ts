import type { NextRequest } from "next/server";
import { memberDenied } from "../../../server/member-auth";
import { getFundamentalSnapshot } from "../../../server/fundamentals.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function GET(request: NextRequest) {
  const denied = await memberDenied(request);
  if (denied) return denied;
  const snapshot = await getFundamentalSnapshot({ env: process.env });
  // No user-supplied provider URL, API credential, or time travel parameter.
  return Response.json(snapshot, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
