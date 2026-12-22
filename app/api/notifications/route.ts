import type {NextRequest} from 'next/server';
import {database,identity} from '../../../server/member-auth';
import {privateJson,fail} from '../../../server/editorial';

export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 try {
  const sql=database();
  if(!sql)return fail("Notifikasi belum tersedia.");
  const user=await identity(req);
  // Match the public page's latest public card, even if it is still waiting.
  const predictions=await sql`SELECT id::text AS id,title,
      coalesce(reveal_at<=now(),true) AS ready,
      extract(epoch from (reveal_at-now()))::float8 AS delay
    FROM sc_predictions WHERE deleted_at IS NULL AND
    (${!!user} OR id=(SELECT id FROM sc_predictions WHERE deleted_at IS NULL AND audience='public' ORDER BY id DESC LIMIT 1))
    ORDER BY id DESC LIMIT 60`;
  const prediksi=predictions.filter(p=>p.ready).map(p=>({id:p.id,title:p.title}));
  const next=Math.min(30,...predictions.filter(p=>!p.ready).map(p=>Number(p.delay)));
  if(!user)return privateJson({prediksi,next});
  const [berita,golden]=await Promise.all([
   sql`SELECT article_key AS id,title FROM sc_market_news_archive WHERE article_key LIKE 'pub:%'
    AND length(btrim(summary))>=35 AND url NOT LIKE 'https://news.google.com/%'
    AND published_at>now()-interval '168 hours' AND published_at<=now() ORDER BY published_at DESC,article_key LIMIT 250`.catch(()=>null),
   sql`SELECT item->>'id' AS id,concat(item->>'market',' · ',upper(item->>'side'),' ',item->>'timeframe') AS title
    FROM sc_market_board b CROSS JOIN LATERAL jsonb_array_elements(b.members->'rows') AS item
    WHERE b.id=1 AND item->>'id' IS NOT NULL AND (item->>'status' IN ('pending','active') OR
    (item->>'createdAt')::numeric>extract(epoch from now()-interval '7 days'))
    ORDER BY (item->>'createdAt')::numeric DESC LIMIT 250`.catch(()=>null)
  ]);
  return privateJson({username:user.username,role:user.role,prediksi,next,berita,golden});
 }catch{return fail("Notifikasi belum dapat dimuat.")}
}
