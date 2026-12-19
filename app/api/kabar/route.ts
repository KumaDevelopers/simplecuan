import { load } from "cheerio";
import { after,type NextRequest } from "next/server";
import { database,memberDenied } from "../../../server/member-auth";
import { privateJson,fail } from "../../../server/editorial";
import { readNewsBody, publisherPreview } from "../../../server/news-preview";
import { newsSources, newsSearchUrl, safeNewsLink, detailFetchUrl, headlineMatch, classifyNews, relevantNews, normalizeHeadline, articleDate, mergeNews, mapLimited, type NewsSource, type NewsArticle } from "../../../lib/market-news.mjs";

import { isRecentNews,NEWS_SOURCE_LIMIT,newsQuery } from "../../../lib/news-retention.mjs";
import { matchingArticle,publicArticleLinks,readableArticles,publisherIndexes } from "../../../server/news-resolve";
import { archiveFeed,refreshNewsArchive } from "../../../server/news-archive";

export const runtime = "nodejs";
export const maxDuration = 55;

async function readFeed(url:string,source:NewsSource,google=false):Promise<NewsArticle[]> {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(3500),cache:'no-store',headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}});
    if(!response.ok)return [];
    const xml=await readNewsBody(response,2_000_000);
    if(!xml)return [];
    const $=load(xml,{xml:true});
    const articles:NewsArticle[]=[];
    $("item, entry").slice(0,NEWS_SOURCE_LIMIT).each((_,node)=>{
      const entry=$(node);
      let title=normalizeHeadline(load(entry.children("title").first().text()).text());
      if(google){const publisherUrl=entry.children("source").attr("url");if(!publisherUrl||!safeNewsLink(publisherUrl,source))return;const publisher=normalizeHeadline(entry.children("source").text());if(publisher&&title.endsWith(" - "+publisher))title=title.slice(0,-publisher.length-3).trim();}
      const raw=entry.children("link[rel='alternate']").attr("href")||entry.children("link").first().attr("href")||entry.children("link").first().text()||entry.children("guid").text();
      let link=safeNewsLink(raw.trim(),source,google);
      // Some syndicated feeds include the publisher URL explicitly in their description.
      if(google){const direct=matchingArticle(publicArticleLinks(entry.children('description').first().text(),url,source),title,source);if(direct)link=direct;}
      if(!link||title.length<15||(source.filter&&!relevantNews(title)))return;
      const date=entry.children("pubDate, published, dc\\:date").first().text().trim();
      const publishedAt=articleDate(source.name==='Investing.com'&&/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(date)?date.replace(' ','T')+'Z':date);
      if(!isRecentNews({publishedAt}))return;
      const rawPreview=google?'':entry.children('description, summary').first().text()||entry.children('content\\:encoded, content').first().text();
      const summary=publisherPreview(rawPreview,title)||(!google?publisherPreview(entry.children('content\\:encoded, content').first().text(),title):null);
      articles.push({title:title.slice(0,240),url:link,source:source.name,category:classifyNews(title,source.topic),publishedAt,summary});
    });
    return mergeNews(articles,NEWS_SOURCE_LIMIT);
  }catch{return [];}
}
const listingPaths:Record<string,RegExp>={
  "MIFX":/^\/news\/(?:read-news|detail|article)\/[^/]+/,
  "Coinvestasi":/^\/berita\/[^/]+\/?$/,
  "Indodax Academy":/^\/academy\/(?!berita\/?$|category\/|tag\/|page\/|author\/)[^/]+\/?$/,
  "TokoNews":/^\/(?!category\/|tag\/|author\/|page\/|crypto\/?$)[a-z0-9-]+(?:\/[a-z0-9-]+)?\/?$/i,
  "CNBC Indonesia":/^\/(market|research|news)\/\d[\d-]+\//,
  "detikFinance":/^\/[^/]+\/d-\d+\/[^/]+/,
  "Kompas Money":/^\/read\/\d{4}\/\d{2}\/\d{2}\/\d+\/[^/]+/,
  "Liputan6":/^\/bisnis\/read\/\d+\/[^/]+/,
  "Okezone":/^\/read\/\d{4}\/\d{2}\/\d{2}\/\d+\/\d+\/[^/]+/,
  "Bareksa":/^\/berita\/[^/]+\/\d{4}-\d{2}-\d{2}\/[^/]+/,
  "Katadata":/^\/finansial\/[^/]+\/[^/]+\/[^/]+/,
  "Kitco":/^\/news\/article\/\d{4}-\d{2}-\d{2}\/[^/]+/,
  "FXEmpire":/^\/news\/article\/[^/]+/,
  "Reuters":/^\/(?:markets|world|business)\/.+-\d{4}-\d{2}-\d{2}\/?$/,
  "CNBC":/^\/\d{4}\/\d{2}\/\d{2}\/[^/]+\.html$/,

};
async function readListing(source:NewsSource,google:NewsArticle[]):Promise<NewsArticle[]>{
 const pattern=listingPaths[source.name];if(!pattern&&!google.length)return [];
 try{const response=await fetch(source.url,{signal:AbortSignal.timeout(3500),cache:'no-store'});if(!response.ok)return [];const html=await readNewsBody(response,3_000_000);if(!html)return [];const $=load(html);const items:NewsArticle[]=[];
 $("article a[href], main a[href], a[href]:has(h2,h3,h4)").each((_,node)=>{const a=$(node);let url:URL;try{url=new URL(a.attr("href")??"",source.url)}catch{return}if(!pattern?.test(url.pathname))return;const link=safeNewsLink(url.href,source);const title=normalizeHeadline(a.find("h2,h3,h4,[class*='title']").first().text()||a.attr("title")||a.text());if(!link||title.length<20||(source.filter&&!relevantNews(title)))return;items.push({title:title.slice(0,240),url:link,source:source.name,category:classifyNews(title,source.topic),publishedAt:null});});// For any of the 36 sources, recover exact matching article links from its public index.
 const candidates=publicArticleLinks(html,source.url,source);
 if(source.name==='Okezone'){
  $('[data-title][data-date][data-link]').each((_,el)=>{
   const a=$(el),title=normalizeHeadline(a.attr('data-title')),link=detailFetchUrl(a.attr('data-link')||'',source);
   const date=/^(\d{4})(\d{2})(\d{2})$/.exec(a.attr('data-date')||'');
   if(!date||!link||!pattern?.test(new URL(link).pathname)||!relevantNews(title)||title.length<15)return;
   const publishedAt=articleDate(date[1]+'-'+date[2]+'-'+date[3]+'T00:00:00+07:00');
   if(isRecentNews({publishedAt}))items.unshift({source:source.name,url:link,title,category:classifyNews(title,source.topic),publishedAt});
  });
 }
 for(const item of google){const url=matchingArticle(candidates,item.title,source);if(url)items.unshift({...item,url,summary:candidates.find(row=>row.url===url&&headlineMatch(row.title,item.title)&&row.summary)?.summary||item.summary});}
 return mergeNews(items,NEWS_SOURCE_LIMIT);
 }catch{return [];}
}
async function collect(source:NewsSource,primary:NewsArticle[]):Promise<NewsArticle[]> {
  const [google,indexed]=await Promise.all([
    readFeed(newsSearchUrl(source),source,true),publisherIndexes(source)
  ]);

  // Prefer public publisher URLs and keep RSS descriptions even when a newer
  // sitemap or aggregator lists the same item without any description.
  const dated:NewsArticle[]=[];
  const exact=new Map<string,NewsArticle>();
  for(const a of primary)exact.set(a.url,a);
  for(const row of indexed){
    const a=exact.get(row.url);
    if(a&&headlineMatch(a.title,row.title)){
      if(!a.summary&&row.summary)a.summary=row.summary;
      continue;
    }
    const publishedAt=articleDate(row.publishedAt||'');
    if(!isRecentNews({publishedAt})||row.title.length<15||(source.filter&&!relevantNews(row.title)))continue;
    const item={source:source.name,title:row.title.slice(0,240),url:row.url,publishedAt,category:classifyNews(row.title,source.topic),summary:row.summary};
    dated.push(item);exact.set(row.url,item);
  }
  const unmatched=google.filter(g=>!primary.some(a=>headlineMatch(a.title,g.title)));
  const needsText=primary.filter(a=>!a.summary);
  const listing=primary.length>=4&&!unmatched.length&&!needsText.length?[]:await readListing(source,[...unmatched,...needsText]);
  const direct=[...primary.map(a=>a.summary?a:{...a,summary:listing.find(l=>l.url===a.url&&l.summary&&headlineMatch(l.title,a.title))?.summary}),...listing];
  const withDates=[...direct,...dated].map(a=>({...a,publishedAt:a.publishedAt??google.find(g=>headlineMatch(g.title,a.title))?.publishedAt??null})).filter(a=>isRecentNews(a));
  // A sitemap can be newer than RSS or the homepage. Do not let a
  // title-only copy erase a verified preview on the same canonical URL.
  const decks=new Map(withDates.filter(a=>a.summary).map(a=>[a.url,a]));
  for(const item of withDates){
    const deck=decks.get(item.url);
    if(!item.summary&&deck&&headlineMatch(item.title,deck.title))item.summary=deck.summary;
  }
  const resolved=withDates.filter(a=>!!detailFetchUrl(a.url,source));
  return mergeNews(resolved,NEWS_SOURCE_LIMIT);
}
async function update(sql:NonNullable<ReturnType<typeof database>>){
 return refreshNewsArchive(sql,async save=>{
  const end=Date.now()+40000;
  // Save publisher RSS first. A slow index or unavailable source cannot block it.
  const fast=await mapLimited(newsSources,10,async source=>{
   try{return mergeNews((await Promise.all((source.rss??[]).map(url=>readFeed(url,source)))).flat(),NEWS_SOURCE_LIMIT)}
   catch{return []}
  });
  await save(await readableArticles(fast,newsSources,Date.now()));
  for(let i=0;i<newsSources.length&&Date.now()<end-9000;i+=12){
   const batch=newsSources.slice(i,i+12);
   const groups=await mapLimited(batch,12,async source=>{
    try{return await collect(source,fast[newsSources.indexOf(source)])}catch{return []}
   });
   await save(await readableArticles(groups,batch,Math.min(end,Date.now()+2800)));
  }
  return [];
 });
}
export async function GET(request:NextRequest){
 const job=!!process.env.CRON_SECRET&&request.headers?.get('authorization')==='Bearer '+process.env.CRON_SECRET;
 if(!job){const denied=await memberDenied(request);if(denied)return denied;}
 const sql=database();if(!sql)return fail('Koneksi arsip berita belum tersedia.');
 try{
  if(job){
   const status=await update(sql);
   return status==='failed'?fail('Belum ada artikel yang dapat disimpan.',503):privateJson({status});
  }
  const {due,...feed}=await archiveFeed(sql,newsQuery(request.nextUrl.searchParams,newsSources));
  if(due)after(async()=>{try{await update(sql)}catch{console.error('News background refresh failed')}});
  return privateJson({...feed,refreshing:feed.refreshing||due});
 }catch{return fail('Arsip berita belum tersedia. Periksa migrasi database atau coba lagi.');}
}
