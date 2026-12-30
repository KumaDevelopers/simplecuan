import { after } from "next/server";
import { queueNews, syncNews } from "../../../server/telegram-fx.mjs";
import { telegram } from "../../../server/orlena.mjs";
import type { NextRequest } from "next/server";
import { database, identity } from "../../../server/member-auth";
import { adminAccess, clean, fail, privateJson, readInput, validId } from "../../../server/editorial";
import { economicCalendar } from "../../../lib/public-market.mjs";
import { todayHighImpactNews } from "../../../lib/high-impact-news.mjs";

const biases = ["usd_up", "usd_down", "mixed"];
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sql = database();
  if (!sql) return fail("Prediksi belum tersedia.");
  try {
    const user = request.nextUrl.searchParams.get("scope") === "public" ? null : await identity(request).catch(() => null);
    const admin = user?.role === "admin";
    const member = Boolean(user);
    const [result] = await sql`
      WITH latest AS (SELECT id FROM sc_predictions WHERE audience='public' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1),
      cards AS (
        SELECT p.id::text AS id, title, release_at, reveal_at, audience,
          (reveal_at > now()) IS TRUE AS waiting,
          CASE WHEN ${admin} OR reveal_at IS NULL OR reveal_at <= now() THEN analysis END AS analysis,
          CASE WHEN ${admin} OR reveal_at IS NULL OR reveal_at <= now() THEN bias END AS bias,
          CASE WHEN ${admin} OR reveal_at IS NULL OR reveal_at <= now() THEN verdict END AS verdict
        FROM sc_predictions p
        WHERE deleted_at IS NULL AND (${member} OR p.id = (SELECT id FROM latest))
        ORDER BY p.id DESC LIMIT 60
      )
      SELECT
        (SELECT coalesce(jsonb_agg(cards ORDER BY cards.id::bigint DESC), '[]'::jsonb) FROM cards) AS items,
        count(*) FILTER (WHERE verdict='valid')::int AS valid,
        count(*) FILTER (WHERE verdict='failed')::int AS failed,
        now() AS "serverTime"
      FROM sc_predictions
      WHERE deleted_at IS NULL AND verdict IS NOT NULL
        AND release_at <= now() AND (reveal_at IS NULL OR reveal_at <= now())
        AND (audience='public' OR ${member})`;
    return privateJson(result);
  } catch {
    return fail("Prediksi belum dapat dimuat. Periksa migrasi database.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await adminAccess(request);
    if (admin instanceof Response) return admin;
    const notify = async (id: unknown, editOnly=false) => {
      try {
        await queueNews(admin.sql,id,editOnly);
        after(async()=>{try { await syncNews(admin.sql,telegram); } catch { console.warn("News sync pending"); }});
      } catch { console.warn("News queue unavailable"); }
    }
    const data = await readInput(request);
    if (!data) return fail("Isi permintaan tidak valid.", 400);
    if (data.action === "delete" && validId(data.id)) {
      await admin.sql`UPDATE sc_predictions SET deleted_at=now() WHERE id=${data.id} AND deleted_at IS NULL`;
      return privateJson({ ok: true });
    }
    if (data.action === "audience") {
      if (!validId(data.id) || (data.audience !== "member" && data.audience !== "public")) return fail("Akses prediksi tidak valid.", 400);
      const rows = await admin.sql`UPDATE sc_predictions SET audience=${data.audience} WHERE id=${data.id} AND deleted_at IS NULL RETURNING id`;
      if (rows.length && data.audience==="public") await notify(data.id);
      return rows.length ? privateJson({ok:true}) : fail("Prediksi tidak ditemukan.",404);
    }
    if (data.action === "bias") {
      const { id, bias } = data;
      if (!validId(id) || typeof bias !== "string" || !biases.includes(bias)) return fail("Arah tidak valid.", 400);
      const rows = await admin.sql`UPDATE sc_predictions SET bias=${bias},
        verdict=CASE WHEN bias IS DISTINCT FROM ${bias} THEN NULL ELSE verdict END
        WHERE id=${id} AND deleted_at IS NULL RETURNING id,audience`;
      if (rows[0]?.audience==="public") await notify(id,true);
      return rows.length ? privateJson({ok:true}) : fail("Prediksi tidak ditemukan.",404);
    }
    if (data.action === "grade") {
      const verdict = data.verdict === "" ? null : data.verdict;
      if (!validId(data.id) || (verdict !== null && verdict !== "valid" && verdict !== "failed")) {
        return fail("Pilih hasil yang valid.", 400);
      }
      const rows = await admin.sql`UPDATE sc_predictions SET verdict=${verdict}
        WHERE id=${data.id} AND deleted_at IS NULL AND release_at <= now()
          AND (reveal_at IS NULL OR reveal_at <= now()) RETURNING id`;
      if (!rows.length) return fail("Penilaian dibuka setelah rilis dan jam tayang.", 409);
      return privateJson({ ok: true });
    }

    const eventId = typeof data.eventId === 'string' ? data.eventId : '';
    if (!eventId) return fail('Pilih rilis dari kalender.',400);
    const now=Date.now();
    const feed=await economicCalendar((url,init)=>fetch(url,{...init,next:{revalidate:120}}),now);
    const selected=todayHighImpactNews(feed,now).find(e=>e.id===eventId);
    if(!selected) return fail('Rilis tidak lagi tersedia. Segarkan kalender.',409);
    const title = (`[${selected.currency}] ${selected.title.trim()}`).slice(0,100);
    const analysis = clean(data.analysis, 4000);
    const releaseAt = selected.scheduledAt*1000;
    const revealAt = typeof data.revealAt === "string" ? Date.parse(data.revealAt) : NaN;
    const { audience, bias } = data;
    if (!title || !Number.isFinite(releaseAt) || !Number.isFinite(revealAt) ||
      (audience !== "public" && audience !== "member") || typeof bias !== "string" || !biases.includes(bias) ||
      typeof data.analysis !== "string" || data.analysis.length > 4000) {
      return fail("Lengkapi judul, waktu rilis, jam tayang, arah prediksi dan jenis akses.", 400);
    }
    const [created] = await admin.sql`INSERT INTO sc_predictions(title,analysis,release_at,reveal_at,audience,bias)
      VALUES(${title},${analysis},${new Date(releaseAt).toISOString()},${new Date(revealAt).toISOString()},${audience},${bias}) RETURNING id`;
    if (audience==="public") await notify(created.id);
    return privateJson({ ok: true }, 201);
  } catch {
    return fail("Prediksi belum tersimpan.");
  }
}
