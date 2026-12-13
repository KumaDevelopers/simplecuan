import { createHash, randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { adminConfig, hasAdminSession } from "./admin-auth";

const secure = process.env.NODE_ENV === "production";
export const memberCookieName = secure ? "__Host-simplecuan" : "simplecuan";
const sessionSeconds = 7 * 86400;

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
    WHERE s.id_hash=${digest(token)} AND s.expires_at > now() AND m.slot IS NOT NULL`;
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

export async function openMemberSession(sql: NonNullable<ReturnType<typeof database>>, username: string, hash: string) {
  const token = randomBytes(32).toString("hex");
  const [, rows] = await sql.transaction([
    sql`DELETE FROM sc_member_sessions WHERE expires_at <= now()`,
    sql`INSERT INTO sc_member_sessions (id_hash, username, expires_at)
      SELECT ${digest(token)}, username, now() + make_interval(secs => ${sessionSeconds})
      FROM sc_members WHERE username=${username} AND password_hash=${hash} AND slot IS NOT NULL
      RETURNING username`
  ]);
  return rows.length ? token : null;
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
