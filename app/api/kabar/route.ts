import { load } from "cheerio";
import { after,type NextRequest } from "next/server";
import { database,memberDenied } from "../../../server/member-auth";
import { privateJson,fail } from "../../../server/editorial";
import { readNewsBody, publisherPreview } from "../../../server/news-preview";
import { newsSources, newsSearchUrl, safeNewsLink, detailFetchUrl, headlineMatch, classifyNews, relevantNews, normalizeHeadline, articleDate, mergeNews, mapLimited, type NewsSource, type NewsArticle } from "../../../lib/market-news.mjs";

import { isRecentNews,NEWS_SOURCE_LIMIT,newsQuery } from "../../../lib/news-retention.mjs";
import { matchingArticle,publicArticleLinks } from "../../../server/news-resolve";
import { archiveFeed,refreshNewsArchive } from "../../../server/news-archive";

export const runtime = "nodejs";
export const maxDuration = 40;

async function readFeed(url:string,source:NewsSource,google=false):Promise<NewsArticle[]> {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(3500),next:{revalidate:600},headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}});
    if(!response.ok)return [];
    const xml=await readNewsBody(response,2_000_000);
    if(!xml)return [];
    const $=load(xml,{xml:true});
    const articles:NewsArticle[]=[];
    $("item, entry").slice(0,NEWS_SOURCE_LIMIT).each((_,node)=>{
      const entry=$(node);
      let title=normalizeHeadline(load(entry.children("title").first().text()).text());
      if(google){const publisherUrl=entry.children("source").attr("url");if(!publisherUrl||!safeNewsLink(publisherUrl,source))return;const publisher=normalizeHeadline(entry.children("source").text());if(publisher&&title.endsWith(" - "+publisher))title=title.slice(0,-publisher.length-3).trim();}
      const raw=entry.children("link[rel='alternate']").attr("href")||entry.children("link").first().attr("href")||entry.children("link").first().text();
      let link=safeNewsLink(raw.trim(),source,google);
      // Some syndicated feeds include the publisher URL explicitly in their description.
      if(google){const direct=matchingArticle(publicArticleLinks(entry.children('description').first().text(),url,source),title,source);if(direct)link=direct;}
      if(!link||title.length<15||(source.filter&&!relevantNews(title)))return;
      const publishedAt=articleDate(entry.children("pubDate, published, dc\\:date").first().text());
      if(!isRecentNews({publishedAt}))return;
      const rawPreview=google?'':entry.children('description, summary').first().text()||entry.children('content\\:encoded, content').first().text();
      const summary=publisherPreview(rawPreview,title);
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
 try{const response=await fetch(source.url,{signal:AbortSignal.timeout(3500),next:{revalidate:600}});if(!response.ok)return [];const html=await readNewsBody(response,3_000_000);if(!html)return [];const $=load(html);const items:NewsArticle[]=[];
 $("article a[href], main a[href], a[href]:has(h2,h3,h4)").each((_,node)=>{const a=$(node);let url:URL;try{url=new URL(a.attr("href")??"",source.url)}catch{return}if(!pattern?.test(url.pathname))return;const link=safeNewsLink(url.href,source);const title=normalizeHeadline(a.find("h2,h3,h4,[class*='title']").first().text()||a.attr("title")||a.text());if(!link||title.length<20||(source.filter&&!relevantNews(title)))return;items.push({title:title.slice(0,240),url:link,source:source.name,category:classifyNews(title,source.topic),publishedAt:null});});// For any of the 36 sources, recover exact matching article links from its public index.
 const candidates=publicArticleLinks(html,source.url,source);
 for(const item of google){const url=matchingArticle(candidates,item.title,source);if(url)items.push({...item,url});}
 return mergeNews(items,NEWS_SOURCE_LIMIT);
 }catch{return [];}
}
async function collect(source:NewsSource):Promise<NewsArticle[]> {
  const [primaryFeeds,google]=await Promise.all([
    Promise.all((source.rss??[]).map(url=>readFeed(url,source))),
    readFeed(newsSearchUrl(source),source,true)
  ]);
  const primary=mergeNews(primaryFeeds.flat(),NEWS_SOURCE_LIMIT);
  const unmatched=google.filter(g=>!primary.some(a=>headlineMatch(a.title,g.title)));
  const listing=primary.length>=4&&!unmatched.length?[]:await readListing(source,unmatched);
  const direct=[...primary,...listing];
  const withDates=direct.map(a=>({...a,publishedAt:a.publishedAt??google.find(g=>headlineMatch(g.title,a.title))?.publishedAt??null})).filter(a=>isRecentNews(a));
  const resolved=withDates.filter(a=>!!detailFetchUrl(a.url,source));
  return mergeNews([...resolved,...withDates.filter(a=>!resolved.some(r=>headlineMatch(r.title,a.title))),...google.filter(a=>!withDates.some(r=>headlineMatch(r.title,a.title)))],NEWS_SOURCE_LIMIT);
}
export async function GET(request:NextRequest){
  const denied=await memberDenied(request);if(denied)return denied;
  const sql=database();if(!sql)return fail('Koneksi arsip berita belum tersedia.');
  try{
    const {due,...feed}=await archiveFeed(sql,newsQuery(request.nextUrl.searchParams,newsSources));
    // Send the archive first. The DB lease serializes refreshes across instances.
    if(due)after(async()=>{
      try{await refreshNewsArchive(sql,async()=> (await mapLimited(newsSources,12,collect)).flat());}
      catch{console.error('News background refresh failed');}
    });
    return privateJson({...feed,refreshing:feed.refreshing||due});
  }catch(error){console.error('Market news archive unavailable',error instanceof Error?error.name:'Unknown error');return fail('Arsip berita belum tersedia. Periksa migrasi database atau coba lagi.');}
}
