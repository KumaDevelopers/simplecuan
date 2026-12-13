import type { NextRequest } from "next/server";
import { adminAccess, clean, fail, privateJson, readInput } from "../../../server/editorial";
import { makeAdminPasswordHash } from "../../../server/admin-credentials.mjs";

export async function GET(request: NextRequest) {
  try {
    const admin = await adminAccess(request, false);
    if (admin instanceof Response) return admin;
    return privateJson(await admin.sql`SELECT username, slot FROM sc_members ORDER BY slot NULLS LAST, username`);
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
    if (data?.action === "revoke") {
      await admin.sql.transaction([
        admin.sql`UPDATE sc_members SET slot=NULL WHERE username=${username}`,
        admin.sql`DELETE FROM sc_member_sessions WHERE username=${username}`,
      ]);
      return privateJson({ ok: true });
    }
    const password = data?.password;
    if (typeof password !== "string" || password.length < 10 || password.length > 128) return fail("Kata sandi member harus berisi 10–128 karakter.", 400);
    const hash = await makeAdminPasswordHash(password);
    if (data?.action === "reset") {
      const [rows] = await admin.sql.transaction([
        admin.sql`UPDATE sc_members SET password_hash=${hash} WHERE username=${username} RETURNING username`,
        admin.sql`DELETE FROM sc_member_sessions WHERE username=${username}`,
      ]);
      return rows.length ? privateJson({ ok: true }) : fail("Akun tidak ditemukan.", 404);
    }
    if (data?.action === "restore") {
      const rows = await admin.sql`UPDATE sc_members
        SET slot=(SELECT candidate FROM generate_series(1,10) AS free(candidate)
          WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=free.candidate)
          ORDER BY candidate LIMIT 1), password_hash=${hash}
        WHERE username=${username} AND slot IS NULL
          AND (SELECT count(*) FROM sc_members WHERE slot IS NOT NULL) < 10
        RETURNING username`;
      return rows.length ? privateJson({ ok: true }) : fail("Slot penuh atau akun tidak dapat diaktifkan.", 409);
    }
    if (data?.action !== "create") return fail("Aksi tidak valid.", 400);
    const rows = await admin.sql`INSERT INTO sc_members (username,password_hash,slot)
      SELECT ${username}, ${hash}, candidate FROM generate_series(1,10) AS free(candidate)
      WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=free.candidate)
      ORDER BY candidate LIMIT 1 ON CONFLICT DO NOTHING RETURNING username`;
    return rows.length ? privateJson({ ok: true }) : fail("Slot penuh, username sudah dipakai, atau slot baru saja diambil. Periksa daftar member.", 409);
  } catch {
    return fail("Perubahan akses belum tersimpan.");
  }
}
