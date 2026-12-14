import { load } from "cheerio";
import type { NextRequest } from "next/server";
import { memberDenied } from "../../../server/member-auth";
import { privateJson } from "../../../server/editorial";
import { newsSources, newsSearchUrl, safeNewsLink, classifyNews, relevantNews, normalizeHeadline, articleDate, mergeNews, type NewsSource, type NewsArticle } from "../../../lib/market-news.mjs";

export const runtime = "nodejs";
export const maxDuration = 20;

async function readFeed(url:string,source:NewsSource,google=false):Promise<NewsArticle[]> {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(4500),next:{revalidate:600},headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}});
    if(!response.ok)return [];
    const xml=await response.text();
    if(xml.length>2_000_000)return [];
    const $=load(xml,{xml:true});
    const articles:NewsArticle[]=[];
    $("item, entry").slice(0,50).each((_,node)=>{
      const entry=$(node);
      let title=normalizeHeadline(load(entry.children("title").first().text()).text());
      if(google){const publisherUrl=entry.children("source").attr("url");if(!publisherUrl||!safeNewsLink(publisherUrl,source))return;const publisher=normalizeHeadline(entry.children("source").text());if(publisher&&title.endsWith(" - "+publisher))title=title.slice(0,-publisher.length-3).trim();}
      const raw=entry.children("link[rel='alternate']").attr("href")||entry.children("link").first().attr("href")||entry.children("link").first().text();
      const link=safeNewsLink(raw.trim(),source,google);
      if(!link||title.length<15||(source.filter&&!relevantNews(title)))return;
      const publishedAt=articleDate(entry.children("pubDate, published, updated, dc\\:date").first().text());
      if(publishedAt&&Date.parse(publishedAt)<Date.now()-30*86400000)return;
      articles.push({title:title.slice(0,240),url:link,source:source.name,category:classifyNews(title,source.topic),publishedAt});
    });
    return mergeNews(articles,12);
  }catch{return [];}
}
const listingPaths:Record<string,RegExp>={
  "MIFX":/^\/news\/(?:read-news|detail|article)\/[^/]+/,
  "Coinvestasi":/^\/berita\/[^/]+\/?$/,
  "Indodax Academy":/^\/academy\/(?!berita\/?$|category\/|tag\/|page\/|author\/)[^/]+\/?$/,
  "TokoNews":/^\/(?!category\/|tag\/|author\/|page\/|crypto\/?$)[a-z0-9-]+(?:\/[a-z0-9-]+)?\/?$/i,
  "CNBC Indonesia":/^\/(market|research|news)\/\d[\d-]+\//,
};
async function readListing(source:NewsSource):Promise<NewsArticle[]>{
 const pattern=listingPaths[source.name];if(!pattern)return [];
 try{const response=await fetch(source.url,{signal:AbortSignal.timeout(4500),next:{revalidate:600}});if(!response.ok)return [];const html=await response.text();if(html.length>3_000_000)return [];const $=load(html);const items:NewsArticle[]=[];
 $("article a[href], main a[href], a[href]:has(h2,h3,h4)").each((_,node)=>{const a=$(node);let url:URL;try{url=new URL(a.attr("href")??"",source.url)}catch{return}if(!pattern.test(url.pathname))return;const link=safeNewsLink(url.href,source);const title=normalizeHeadline(a.find("h2,h3,h4,[class*='title']").first().text()||a.attr("title")||a.text());if(!link||title.length<20||(source.filter&&!relevantNews(title)))return;items.push({title:title.slice(0,240),url:link,source:source.name,category:classifyNews(title,source.topic),publishedAt:null});});return mergeNews(items,8);
 }catch{return [];}
}
async function collect(source:NewsSource){
  const primary=mergeNews((await Promise.all((source.rss??[]).map(url=>readFeed(url,source)))).flat(),12);
  const articles=primary.length>=4?primary:mergeNews([...primary,...(await Promise.all([readFeed(newsSearchUrl(source),source,true),readListing(source)])).flat()],12);
  return {name:source.name,url:source.url,count:articles.length,articles};
}
export async function GET(request:NextRequest){
  const denied=await memberDenied(request);if(denied)return denied;
  const results=await Promise.all(newsSources.map(collect));
  const articles=mergeNews(results.flatMap(s=>s.articles),144);
  return privateJson({articles,sources:results.map(({name,url})=>({name,url,count:articles.filter(a=>a.source===name).length})),updatedAt:new Date().toISOString()});
}
