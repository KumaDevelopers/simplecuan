import {load} from 'cheerio';
import {newsCache} from '../lib/news-cache';
import {detailFetchUrl,headlineMatch,type NewsSource} from '../lib/market-news.mjs';
import {readNewsBody,publisherPreview} from './news-preview';

type Candidate={title:string;url:string;summary?:string|null};
const indexes=newsCache<Candidate[]>(72,rows=>rows.length?300000:30000);

// Match actual, explicitly published URLs. Do not decode opaque Google IDs,
// guess slugs, follow arbitrary links, or bypass restricted content.
export function matchingArticle(rows:Candidate[],title:string,source:NewsSource):string|null{
 const matches=new Set(rows.filter(row=>headlineMatch(row.title,title)).map(row=>detailFetchUrl(row.url,source)).filter((url):url is string=>!!url));
 return matches.size===1?[...matches][0]:null;
}
export function publicArticleLinks(html:string,base:string,source:NewsSource):Candidate[]{
 const $=load(html),rows:Candidate[]=[];
 $('a[href]').slice(0,2500).each((_,node)=>{
  const a=$(node);const title=(a.find('h1,h2,h3,h4,[class*="title"]').first().text()||a.attr('title')||a.text()).trim();
  if(title.length<15)return;
  try{const url=detailFetchUrl(new URL(a.attr('href')||'',base).href,source);if(url)rows.push({title,url});}catch{}
 });
 return rows;
}
async function index(url:string,source:NewsSource,rss:boolean):Promise<Candidate[]>{
 // Only configured publisher index/feed URLs are fetched here; no user URLs.
 try{
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(2500),next:{revalidate:300},headers:{Accept:rss?'application/rss+xml,application/atom+xml,application/xml,text/xml':'text/html,application/xhtml+xml'}});
  if(!response.ok){await response.body?.cancel().catch(()=>{});return [];}
  const text=await readNewsBody(response,3_000_000);if(!text)return [];
  if(!rss)return publicArticleLinks(text,url,source);
  const $=load(text,{xml:true}),rows:Candidate[]=[];
  $('item,entry').slice(0,150).each((_,node)=>{
   const item=$(node),title=load(item.children('title').first().text()).text();
   const raw=item.children('link[rel="alternate"]').attr('href')||item.children('link').first().attr('href')||item.children('link').first().text();
   const link=detailFetchUrl(raw.trim(),source);
   if(link)rows.push({title,url:link,summary:publisherPreview(item.children('description,summary').first().text(),title)});
  });
  $('url').slice(0,1000).each((_,node)=>{
   const item=$(node);
   const link=detailFetchUrl(item.children('loc').text().trim(),source);
   const title=load(item.find('news\\:title').first().text()).text().trim();
   if(link&&title)rows.push({title,url:link});
  });
  return rows;
 }catch{return [];}
}
export async function publisherMatch(source:NewsSource,title:string):Promise<Candidate|null>{
 const inputs=[...new Set([...(source.rss||[]),...(source.indexes||[])])].map(url=>({url,rss:true}));inputs.push({url:source.url,rss:false});
 const rows=await Promise.all(inputs.map(({url,rss})=>indexes.load(source.name+'|'+url,()=>index(url,source,rss))));
 const links=rows.flat(),url=matchingArticle(links,title,source);
 if(!url)return null;
 return links.find(row=>row.url===url&&row.summary&&headlineMatch(row.title,title))||{title,url};
}
