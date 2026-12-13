import { createHash, randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { adminConfig, hasAdminSession } from "./admin-auth";
import { deviceLabel, approximateLocation } from "../lib/member-device.mjs";

const secure = process.env.NODE_ENV === "production";
export const memberCookieName = secure ? "__Host-simplecuan" : "simplecuan";
const sessionSeconds = 7 * 86400;
const deviceCookieName = secure ? "__Host-simplecuan-device" : "simplecuan-device";

export type Identity = { username: string; role: "admin" | "member" };
export function database() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const validToken = (token?: string) => token && /^[a-f0-9]{64}$/.test(token);

export async function identity(request: { cookies: Pick<NextRequest["cookies"], "get"> }): Promise<Identity | null> {
  const config = adminConfig();
  if (config && await hasAdminSession(request, config)) return { username: "admin", role: "admin" };
  const token = request.cookies.get(memberCookieName)?.value;
  if (!token || !validToken(token)) return null;
  const sql = database();
  if (!sql) return null;
  const [member] = await sql`SELECT m.username FROM sc_member_sessions s
    JOIN sc_members m ON m.username=s.username
    WHERE s.id_hash=${digest(token)} AND s.expires_at > now() AND s.device_hash IS NOT NULL AND m.slot IS NOT NULL`;
  return member ? { username: member.username, role: "member" } : null;
}

export async function pageIdentity() {
  try {
    const jar = await cookies();
    return await identity({ cookies: jar });
  } catch {
    return null;
  }
}

export async function memberDenied(request: NextRequest) {
  try {
    if (await identity(request)) return null;
    return Response.json({ error: "Masuk dengan akun member." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Sesi belum bisa diperiksa." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function openMemberSession(sql: NonNullable<ReturnType<typeof database>>, username: string, hash: string, request: NextRequest) {
  const token = randomBytes(32).toString("hex");
  const existing = request.cookies.get(deviceCookieName)?.value;
  const device = existing && validToken(existing) ? existing : randomBytes(32).toString("hex");
  const label = deviceLabel(request.headers.get("user-agent") || "");
  const location = approximateLocation(request.headers);
  const [row] = await sql`SELECT sc_open_member_device(${username},${hash},${digest(device)},${label},${location},${digest(token)},${sessionSeconds}) AS status`;
  return { status: String(row?.status || "invalid"), token, device };
}

export async function touchMemberDevice(request: NextRequest) {
  const token = request.cookies.get(memberCookieName)?.value;
  const sql = database();
  if (!sql || !token || !validToken(token)) return;
  await sql`UPDATE sc_member_devices d SET last_seen_at=now(),location_label=${approximateLocation(request.headers)}
    FROM sc_member_sessions s WHERE s.id_hash=${digest(token)} AND s.expires_at>now()
    AND d.username=s.username AND d.device_hash=s.device_hash AND d.last_seen_at<now()-interval '45 seconds'`;
}

export function deviceCookie(response: NextResponse, device: string) {
  response.cookies.set(deviceCookieName, device, { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: 365*86400 });
  return response;
}

export async function closeMemberSession(request: NextRequest) {
  const token = request.cookies.get(memberCookieName)?.value;
  const sql = database();
  if (sql && token && validToken(token)) await sql`DELETE FROM sc_member_sessions WHERE id_hash=${digest(token)}`;
}

export function memberCookie(response: NextResponse, token = "") {
  response.cookies.set(memberCookieName, token, {
    httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: token ? sessionSeconds : 0,
  });
  return response;
}
