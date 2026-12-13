import type { NextRequest } from "next/server";
import { adminConfig, hasAdminSession, sameOrigin } from "./admin-auth";

export const privateJson = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export const fail = (error: string, status = 503) => privateJson({ error }, status);
export function clean(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max) return "";
  return value.trim();
}
export const validId = (id: unknown) => typeof id === "string" && /^[1-9]\d{0,17}$/.test(id);

export async function adminAccess(request: NextRequest, mutate = true) {
  if (mutate && !sameOrigin(request)) return fail("Asal permintaan tidak valid.", 403);
  const config = adminConfig();
  if (!config || !await hasAdminSession(request, config)) return fail("Akses khusus admin.", 403);
  return config;
}

export async function readInput(request: Request, limit = 12500) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const raw = await request.text();
  if (raw.length > limit) return null;
  try {
    const data: unknown = JSON.parse(raw);
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : null;
  } catch {
    return null;
  }
}
