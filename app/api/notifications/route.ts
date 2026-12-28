import {notices} from '../../../lib/market-events.mjs';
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
  const [berita,board]=await Promise.all([
   sql`SELECT article_key AS id,title FROM sc_market_news_archive WHERE article_key LIKE 'pub:%'
    AND length(btrim(summary))>=35 AND url NOT LIKE 'https://news.google.com/%'
    AND published_at>now()-interval '168 hours' AND published_at<=now() ORDER BY published_at DESC,article_key LIMIT 250`.catch(()=>null),
   sql`SELECT members->'targets' AS targets,members->'blocked' AS blocked,
     members->>'at' AS stamp,
     (SELECT jsonb_agg(item) FROM jsonb_array_elements(members->'rows') item
      WHERE (item->>'mode'='live' OR (item->>'mode'='technical-replay' AND item->>'status'='active')) AND item->>'status' IN ('active','tp','sl','cut')
      AND (CASE WHEN item->>'status'='active' THEN coalesce(item->>'fillObservedAt',item->>'filledAt') ELSE item->>'resolvedAt' END)::numeric >= extract(epoch from now())-300) AS signals
      FROM sc_market_board WHERE id=1`.catch(()=>null)
  ]);
  const b=board?.[0],now=Date.now()/1000;
  const events=b&&now-Number(b.stamp)<180?{...notices(b.signals??[],b.blocked??[],now,true),market:b.targets??[]}:{};
  return privateJson({username:user.username,role:user.role,prediksi,next:Math.min(next,15),berita,...events});
 }catch{return fail("Notifikasi belum dapat dimuat.")}
}
