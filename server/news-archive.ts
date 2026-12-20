import {createHash,randomUUID} from 'node:crypto';
import type {database} from './member-auth';
import {newsSources,detailFetchUrl,previewText,type NewsArticle} from '../lib/market-news.mjs';
import {headlineKey,isRecentNews,NEWS_ARCHIVE_LIMIT,NEWS_PAGE_SIZE,type NewsQuery} from '../lib/news-retention.mjs';
type Sql=NonNullable<ReturnType<typeof database>>;
type ArchiveRow={article_key:string;source:string;title:string;url:string;category:string;published_at:string;summary:string|null};
const batchSize=300;

// One shared collector across all member sessions and serverless instances.
// Failed/aborted refreshes release the lease automatically after 90 seconds.
export async function refreshNewsArchive(sql:Sql,collect:(save:(articles:NewsArticle[])=>Promise<void>)=>Promise<NewsArticle[]>){
 const token=randomUUID();
 const [lease]=await sql`UPDATE sc_market_news_refresh SET lease_until=now()+interval '90 seconds',refresh_token=${token} WHERE id=1 AND lease_until<=now() AND (next_refresh_at<=now() OR (NOT last_error AND NOT EXISTS (SELECT 1 FROM sc_market_news_archive WHERE article_key LIKE 'pub:%'))) RETURNING id`;
 if(!lease)return 'skipped';
 let success=false;
 try{
  await sql`DELETE FROM sc_market_news_archive WHERE published_at<=now()-interval '168 hours'`;
  async function save(news:NewsArticle[]){
  const now=Date.now(),records=new Map<string,ArchiveRow>();
  for(const item of news){
   if(!item.publishedAt||!isRecentNews(item,now))continue;
   const source=newsSources.find(s=>s.name===item.source);
   if(!source||!detailFetchUrl(item.url,source)||!previewText(item.summary,item.title))continue;
   // Distinguish publisher-only records from old, mixed-origin previews.
   const article_key='pub:'+createHash('sha256').update(headlineKey({...item,publishedAt:item.publishedAt})).digest('hex');
   const old=records.get(article_key);
   if(old&&!old.url.startsWith('https://news.google.com/')&&item.url.startsWith('https://news.google.com/'))continue;
   records.set(article_key,{article_key,source:item.source,title:item.title.slice(0,240),url:item.url,category:item.category,published_at:item.publishedAt,summary:item.summary?.slice(0,800)||null});
  }
  const rows=[...records.values()];
  for(let i=0;i<rows.length;i+=batchSize){
   await sql`INSERT INTO sc_market_news_archive(article_key,source,title,url,category,published_at,summary)
    SELECT article_key,source,title,url,category,published_at,summary FROM jsonb_to_recordset(${JSON.stringify(rows.slice(i,i+batchSize))}::jsonb) AS a(article_key text,source text,title text,url text,category text,published_at timestamptz,summary text)
    WHERE published_at>now()-interval '168 hours' AND published_at<=now()
    ON CONFLICT(article_key) DO UPDATE SET
      url=CASE WHEN sc_market_news_archive.url NOT LIKE 'https://news.google.com/%' AND excluded.url LIKE 'https://news.google.com/%' THEN sc_market_news_archive.url ELSE excluded.url END,
      published_at=least(sc_market_news_archive.published_at,excluded.published_at),
      summary=CASE WHEN length(coalesce(excluded.summary,''))>length(coalesce(sc_market_news_archive.summary,'')) THEN excluded.summary ELSE sc_market_news_archive.summary END`;
  }
  success ||= rows.length>0;
  }
  await save(await collect(save));
  // Reissued links (for example, an updated title) do not create duplicate articles.
  await sql`DELETE FROM sc_market_news_archive WHERE article_key IN (SELECT article_key FROM (SELECT article_key,row_number() OVER(PARTITION BY source,url ORDER BY (article_key LIKE 'pub:%') DESC,(summary IS NOT NULL) DESC,published_at ASC,article_key) AS duplicate FROM sc_market_news_archive) AS d WHERE duplicate>1)`;
  // Trim oldest rows above the storage capacity; readers always enforce the age cutoff.
  await sql`DELETE FROM sc_market_news_archive WHERE article_key IN (SELECT article_key FROM sc_market_news_archive ORDER BY published_at DESC,article_key OFFSET ${NEWS_ARCHIVE_LIMIT})`;

 }catch(error){console.error('Market news refresh failed',error instanceof Error?error.name:'Unknown error');}
 finally{
  await sql`UPDATE sc_market_news_refresh SET lease_until=now(),refresh_token=NULL,next_refresh_at=now()+CASE WHEN ${success} THEN interval '10 minutes' ELSE interval '2 minutes' END,last_success_at=CASE WHEN ${success} THEN now() ELSE last_success_at END,last_error=NOT ${success} WHERE id=1 AND refresh_token=${token}`;
 }
 return success?'updated':'failed';
}

// Filter, count and page on Neon, so the browser never downloads thousands of rows.
export async function archiveFeed(sql:Sql,{source,category,query,page,date}:NewsQuery){
 const [row]=await sql`WITH fresh AS (
   SELECT * FROM sc_market_news_archive WHERE article_key LIKE 'pub:%'
   AND length(btrim(summary))>=35 AND url NOT LIKE 'https://news.google.com/%'
   AND published_at>now()-interval '168 hours' AND published_at<=now() ORDER BY published_at DESC,article_key LIMIT ${NEWS_ARCHIVE_LIMIT}
 ), filtered AS (
   SELECT * FROM fresh WHERE (${source}='' OR source=${source})
   AND (${category}='Semua' OR category=${category} OR (category='Forex & emas' AND ${category} IN ('Emas','Forex')))
   AND (${query}='' OR strpos(lower(title||' '||source),lower(${query}))>0)
   AND (${date}='' OR to_char(published_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD')=${date})
 ), stats AS (SELECT count(*)::int AS total FROM filtered), bounds AS (
   SELECT total,least(${page}::int,greatest(0,(total-1)/${NEWS_PAGE_SIZE}::int)) AS page FROM stats
 ), page_rows AS (
   SELECT title,url,source,category,published_at,summary,article_key FROM filtered ORDER BY published_at DESC,article_key LIMIT ${NEWS_PAGE_SIZE} OFFSET (SELECT page*${NEWS_PAGE_SIZE} FROM bounds)
 ) SELECT bounds.total,bounds.page,
   (SELECT count(*)::int FROM fresh) AS article_count,
   coalesce((SELECT jsonb_agg(jsonb_build_object('title',title,'url',url,'source',source,'category',category,'publishedAt',published_at,'summary',summary) ORDER BY published_at DESC,article_key) FROM page_rows),'[]'::jsonb) AS articles,
   coalesce((SELECT jsonb_object_agg(source,total) FROM (SELECT source,count(*)::int AS total FROM fresh GROUP BY source) AS per_source),'{}'::jsonb) AS source_counts,
   (SELECT max(published_at) FROM fresh) AS latest_article,r.last_success_at,r.last_error,r.lease_until>now() AS refreshing, ((r.next_refresh_at<=now() OR (NOT r.last_error AND NOT EXISTS (SELECT 1 FROM fresh))) AND r.lease_until<=now()) AS due
 FROM bounds CROSS JOIN sc_market_news_refresh r WHERE r.id=1`;
 if(!row)throw Error('News archive migration required');
 const counts=(row.source_counts||{}) as Record<string,number>;
 return {latestArticle:row.latest_article?new Date(row.latest_article).toISOString():null,due:!!row.due,articles:(Array.isArray(row.articles)?row.articles:[]) as NewsArticle[],total:Number(row.total),totalArticles:Number(row.article_count),page:Number(row.page),pageSize:NEWS_PAGE_SIZE,sources:newsSources.filter(s=>Number(counts[s.name])>0).map(s=>({name:s.name,url:s.url,count:Number(counts[s.name]||0)})),updatedAt:row.last_success_at?new Date(row.last_success_at).toISOString():null,refreshing:!!row.refreshing,refreshError:!!row.last_error};
}
