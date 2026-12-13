import type { NextRequest } from "next/server";
import { adminAccess, clean, fail, privateJson, readInput, validId } from "../../../server/editorial";
import { database } from "../../../server/member-auth";

export async function GET() {
  const sql = database();
  if (!sql) return fail("Sinyal gratis belum tersedia.");
  try {
    return privateJson(await sql`SELECT * FROM sc_free_signals ORDER BY created_at DESC LIMIT 60`);
  } catch {
    return fail("Sinyal gratis belum dapat dimuat.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await adminAccess(request);
    if (admin instanceof Response) return admin;
    const input = await readInput(request);
    if (input?.action === "delete" && validId(input.id)) {
      await admin.sql`DELETE FROM sc_free_signals WHERE id=${input.id}`;
      return privateJson({ ok: true });
    }
    if (input?.action === "result") {
      if (!validId(input.id) || typeof input.pips !== "string") return fail("Sinyal atau hasil pip tidak valid.", 400);
      const text = input.pips.trim().replace(",", ".");
      if (text !== "" && !/^[+-]?\d{1,8}(\.\d)?$/.test(text)) {
        return fail("Masukkan hasil pip, misalnya +75, -43, 0, atau 7,5.", 400);
      }
      const result = text === "" ? null : Number(text);
      const rows = await admin.sql`UPDATE sc_free_signals SET result_pips=${result} WHERE id=${input.id} RETURNING id`;
      if (!rows.length) return fail("Sinyal tidak ditemukan.", 404);
      return privateJson({ ok: true });
    }
    const symbol = clean(input?.symbol, 20).toUpperCase();
    const timeframe = clean(input?.timeframe, 4);
    const direction = input?.direction;
    const values = [input?.entry, input?.tp, input?.sl].map(v =>
      typeof v === "string" && /^\d{1,16}(\.\d{1,12})?$/.test(v) ? Number(v) : NaN);
    const [entry, tp, sl] = values;
    const validOrder = direction === "BUY" ? sl < entry && entry < tp : tp < entry && entry < sl;
    if (!/^[A-Z0-9/]{2,20}$/.test(symbol) || !["M1","M5","M15","M30","H1","H4","D1","W1"].includes(timeframe)
      || (direction !== "BUY" && direction !== "SELL") || !values.every(v => Number.isFinite(v) && v > 0) || !validOrder) {
      return fail("Periksa pair, timeframe, serta urutan Entry, TP dan SL sesuai arah sinyal.", 400);
    }
    const note = clean(input?.note, 1600);
    await admin.sql`INSERT INTO sc_free_signals(symbol,timeframe,direction,entry,tp,sl,note)
      VALUES(${symbol},${timeframe},${direction},${entry},${tp},${sl},${note})`;
    return privateJson({ ok: true }, 201);
  } catch {
    return fail("Sinyal belum tersimpan.");
  }
}
