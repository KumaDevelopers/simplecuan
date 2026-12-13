import type { NextRequest } from "next/server";
import { memberDenied } from "../../../server/member-auth";
import { apiFetch } from "../../../server/api.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function GET(request: NextRequest) {
  const denied = await memberDenied(request);
  if (denied) return denied;
  const response = await apiFetch(request, process.env);
  if (!response) return Response.json({ error: "Endpoint tidak tersedia." }, { status: 404 });
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, headers });
}
