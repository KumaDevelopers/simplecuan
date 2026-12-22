import type { NextRequest } from "next/server";
import { adminAccess, clean, fail, privateJson, readInput } from "../../../server/editorial";
import { getAccessDuration } from "../../../lib/membership.mjs";
import { sealMemberPassword,openMemberPassword } from "../../../server/member-password-vault.mjs";
import { makeAdminPasswordHash } from "../../../server/admin-credentials.mjs";

export async function GET(request: NextRequest) {
  try {
    const admin = await adminAccess(request, false);
    if (admin instanceof Response) return admin;
    return privateJson(await admin.sql`SELECT m.username,(m.password_vault IS NOT NULL) AS password_available,m.customer_name,m.customer_email,m.customer_phone, m.slot, LEAST(m.device_limit,3) AS device_limit, m.created_at, m.membership_plan,m.membership_expires_at,(m.membership_expires_at IS NOT NULL AND m.membership_expires_at<=now()) AS expired,
      (SELECT count(DISTINCT s.device_hash)::int FROM sc_member_sessions s WHERE s.username=m.username AND s.expires_at>now() AND s.revoked_reason IS NULL) AS active_devices,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.device_hash,'label',d.device_label,'location',d.location_label,'first_seen_at',d.first_seen_at,'last_login_at',d.last_login_at,'last_seen_at',d.last_seen_at,'active',EXISTS(SELECT 1 FROM sc_member_sessions s WHERE s.username=d.username AND s.device_hash=d.device_hash AND s.expires_at>now() AND s.revoked_reason IS NULL)) ORDER BY d.last_seen_at DESC) FROM sc_member_devices d WHERE d.username=m.username), '[]'::jsonb) AS devices
      FROM sc_members m ORDER BY m.slot NULLS LAST, m.username`);
  } catch {
    return fail("Daftar member belum tersedia.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await adminAccess(request);
    if (admin instanceof Response) return admin;
    const data = await readInput(request);
    const username = clean(data?.username, 32).toLowerCase();
    if (username === "admin" || !/^[a-z0-9_.-]{3,32}$/.test(username)) return fail("Username harus berisi 3–32 huruf, angka, titik, garis bawah, atau tanda hubung.", 400);
    if (data?.action === "reveal_password") {
      const [row]=await admin.sql`SELECT password_vault FROM sc_members WHERE username=${username}`;
      const password=openMemberPassword(username,row?.password_vault);
      if(password===null)return fail("Password tidak tersedia. Ganti password jika diperlukan.",404);
      await admin.sql`INSERT INTO sc_member_admin_audit(username,action) VALUES(${username},'reveal_member')`;
      return privateJson({password});
    }
    if (data?.action === "set_email") {
      const email=clean(data.email,120).toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail("Email tidak valid.",400);
      const [row]=await admin.sql`WITH updated AS (UPDATE sc_members SET customer_email=${email} WHERE username=${username} RETURNING username),
        audit AS (INSERT INTO sc_member_admin_audit(username,action) SELECT username,'change_email' FROM updated)
        SELECT username FROM updated`;
      return row?privateJson({ok:true}):fail("Akun tidak ditemukan.",404);
    }
    if (data?.action === "revoke") {
      await admin.sql.transaction([
        admin.sql`UPDATE sc_members SET slot=NULL WHERE username=${username}`,
        admin.sql`UPDATE sc_member_sessions SET revoked_reason='revoked',expires_at=LEAST(expires_at,now()) WHERE username=${username} AND revoked_reason IS NULL`,
      ]);
      return privateJson({ ok: true });
    }
    if (data?.action === "device_limit") {
      const limit = Number(data.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 3) return fail("Batas perangkat harus 1–3.",400);
      const [row] = await admin.sql`SELECT sc_set_device_limit(${username},${limit}) AS ok`;
      return row?.ok ? privateJson({ok:true}) : fail("Akun tidak ditemukan.",404);
    }
    if (data?.action === "logout_all") {
      const [row] = await admin.sql`SELECT sc_revoke_member_devices(${username}) AS ok`;
      return row?.ok ? privateJson({ok:true}) : fail("Akun tidak ditemukan.",404);
    }
    const plan = getAccessDuration(data?.plan);
    if (data?.action === "set_plan") {
      if (!plan) return fail("Pilih durasi akun.",400);
      const rows=await admin.sql`UPDATE sc_members SET membership_plan=${plan.id},membership_expires_at=CASE WHEN ${plan.months}=0 THEN NULL ELSE now()+make_interval(months=>${plan.months}) END WHERE username=${username} RETURNING username`;
      return rows.length?privateJson({ok:true}):fail("Akun tidak ditemukan.",404);
    }
    const password = data?.password;
    if (typeof password !== "string" || password.length < 10 || password.length > 128) return fail("Kata sandi member harus berisi 10–128 karakter.", 400);
    const hash = await makeAdminPasswordHash(password),vault=sealMemberPassword(username,password);
    if (data?.action === "reset") {
      const [rows] = await admin.sql.transaction([
        admin.sql`WITH updated AS (UPDATE sc_members SET password_hash=${hash},password_vault=${vault} WHERE username=${username} RETURNING username), audit AS (INSERT INTO sc_member_admin_audit(username,action) SELECT username,'reset_password' FROM updated) SELECT username FROM updated`,
        admin.sql`UPDATE sc_member_sessions SET revoked_reason='password_changed',expires_at=LEAST(expires_at,now()) WHERE username=${username} AND revoked_reason IS NULL`,
      ]);
      return rows.length ? privateJson({ ok: true }) : fail("Akun tidak ditemukan.", 404);
    }
    if (!plan) return fail("Pilih durasi akun.",400);
    if (data?.action === "restore") {
      const [, , rows] = await admin.sql.transaction([admin.sql`LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE`,admin.sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL WHERE status='reserved' AND initiated_at IS NULL AND created_at<now()-interval '10 minutes'`,admin.sql`UPDATE sc_members
        SET slot=(SELECT candidate FROM generate_series(1,10) AS free(candidate)
          WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=free.candidate) AND NOT EXISTS (SELECT 1 FROM sc_doku_orders WHERE reserved_slot=free.candidate)
          ORDER BY candidate LIMIT 1), password_hash=${hash}, password_vault=${vault}, membership_plan=${plan.id}, membership_expires_at=CASE WHEN ${plan.months}=0 THEN NULL ELSE now()+make_interval(months=>${plan.months}) END
        WHERE username=${username} AND slot IS NULL
          AND EXISTS (SELECT 1 FROM generate_series(1,10) AS free(candidate) WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=free.candidate) AND NOT EXISTS (SELECT 1 FROM sc_doku_orders WHERE reserved_slot=free.candidate))
        RETURNING username`]);
      return rows.length ? privateJson({ ok: true }) : fail("Slot penuh atau akun tidak dapat diaktifkan.", 409);
    }
    if (data?.action !== "create") return fail("Aksi tidak valid.", 400);
    const [, , rows] = await admin.sql.transaction([admin.sql`LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE`,admin.sql`UPDATE sc_doku_orders SET status='expired',reserved_slot=NULL WHERE status='reserved' AND initiated_at IS NULL AND created_at<now()-interval '10 minutes'`,admin.sql`INSERT INTO sc_members (username,password_hash,password_vault,slot,membership_plan,membership_expires_at)
      SELECT ${username}, ${hash}, ${vault}, candidate,${plan.id},CASE WHEN ${plan.months}=0 THEN NULL ELSE now()+make_interval(months=>${plan.months}) END FROM generate_series(1,10) AS free(candidate)
      WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=free.candidate) AND NOT EXISTS (SELECT 1 FROM sc_doku_orders WHERE reserved_slot=free.candidate)
      AND NOT EXISTS (SELECT 1 FROM sc_doku_orders WHERE requested_username=${username} AND status IN ('pending','paid'))
      ORDER BY candidate LIMIT 1 ON CONFLICT DO NOTHING RETURNING username`]);
    return rows.length ? privateJson({ ok: true }) : fail("Slot penuh, username sudah dipakai, atau slot baru saja diambil. Periksa daftar member.", 409);
  } catch {
    return fail("Perubahan akses belum tersimpan.");
  }
}
