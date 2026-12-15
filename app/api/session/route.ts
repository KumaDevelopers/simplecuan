import { NextRequest, NextResponse } from "next/server";
import { adminConfig, allowAdminLogin, sameOrigin, adminCookie, openAdminSession, closeAdminSession } from "../../../server/admin-auth";
import { verifyAdminPassword } from "../../../server/admin-credentials.mjs";
import { sessionState, openMemberSession, closeMemberSession, memberCookie, deviceCookie, touchMemberDevice } from "../../../server/member-auth";

export const dynamic = "force-dynamic";

const reply = (body: object, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const invalid = () => reply({ error: "Username atau kata sandi salah, atau akses akun sudah berakhir." }, 401);

export async function GET(request: NextRequest) {
  try {
    const state = await sessionState(request);
    if (state.user?.role === "member" && !state.reason) await touchMemberDevice(request).catch(() => {});
    const response=reply(state);
    return !state.user && state.reason==='device_limit'?memberCookie(response):response;
  } catch {
    return reply({ error: "Sesi belum dapat diperiksa." }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return reply({ error: "Asal permintaan tidak valid." }, 403);
  const config = adminConfig();
  if (!config) return reply({ error: "Login belum dikonfigurasi di server SimpleCuan." }, 503);
  let username: string, password: string;
  try {
    if (Number(request.headers.get("content-length")) > 8192) throw Error();
    const raw = await request.text();
    if (raw.length > 8192) throw Error();
    const data = JSON.parse(raw);
    username = data.username.trim().toLowerCase();
    password = data.password;
    if (!/^[a-z0-9_.-]{3,32}$/.test(username) || typeof password !== "string" || !password || password.length > 512) throw Error();
  } catch {
    return reply({ error: "Periksa format username dan kata sandi." }, 400);
  }
  try {
    if (!await allowAdminLogin(request, config, username)) return reply({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit." }, 429);
    const [member] = username === "admin" ? [] : await config.sql`SELECT password_hash, (membership_expires_at IS NOT NULL AND membership_expires_at<=now()) AS expired FROM sc_members WHERE username=${username} AND slot IS NOT NULL`;
    const hash = member?.password_hash ?? config.passwordHash;
    if (!await verifyAdminPassword(password, hash)) return invalid();
    if (username !== "admin" && !member) return invalid();
    await closeAdminSession(request, config);
    if (username === "admin") {
      await closeMemberSession(request);
      const token = await openAdminSession(config);
      return adminCookie(memberCookie(reply({ user: { username, role: "admin" } })), token);
    }
    const result = await openMemberSession(config.sql, username, hash, request);
    if (result.status === "limit") return deviceCookie(memberCookie(adminCookie(reply({ error: "Batas perangkat terlampaui. Semua perangkat telah dikeluarkan. Silakan masuk kembali." }, 409))), result.device);
    if (result.status !== "ok") return invalid();
    return deviceCookie(memberCookie(adminCookie(reply({ user: { username, role: "member" }, reason: member?.expired ? "expired" : null })), result.token), result.device);
  } catch {
    return reply({ error: "Login sedang tidak tersedia. Periksa koneksi dan skema database." }, 503);
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return reply({ error: "Asal permintaan tidak valid." }, 403);
  let status = 200;
  try {
    const config = adminConfig();
    if (config) await closeAdminSession(request, config);
    await closeMemberSession(request);
  } catch {
    status = 503;
  }
  return adminCookie(memberCookie(reply(status === 200 ? { user: null } : { error: "Sesi di server belum dapat diakhiri." }, status)));
}
