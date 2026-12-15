import {load} from 'cheerio';
import {newsCache} from '../lib/news-cache';
import {detailFetchUrl,headlineMatch,mapLimited,previewText,type NewsArticle,type NewsSource} from '../lib/market-news.mjs';
import {readNewsBody,publisherPreview,publicArticleParagraphs} from './news-preview';

type Candidate={publishedAt?:string;title:string;url:string;summary?:string|null};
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
  try{const url=detailFetchUrl(new URL(a.attr('href')||'',base).href,source);if(!url)return;
   // Associate a deck only with its own headline, never a nearby story.
   const deck=a.next('p,[data-test="article-description"],[class*="excerpt"],[class*="summary"]').first();
   const card=a.closest('article');
   const lead=deck.length?deck:card.find('p').length===1&&card.find('h1,h2,h3,h4').length===1&&a.closest('h1,h2,h3,h4').length?card.find('p'):null;
   const summary=lead&&!lead.find('a').length?publisherPreview(lead.text(),title):null;
   rows.push({title,url,summary});}catch{}
 });
 return rows;
}
async function index(url:string,source:NewsSource,rss:boolean,child=false):Promise<Candidate[]>{
 // Only configured publisher index/feed URLs are fetched here; no user URLs.
 try{
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(2500),next:{revalidate:300},headers:{Accept:rss?'application/rss+xml,application/atom+xml,application/xml,text/xml':'text/html,application/xhtml+xml'}});
  if(!response.ok){await response.body?.cancel().catch(()=>{});return [];}
  const large=source.name==='Kitco'&&rss;
  let text=await readNewsBody(response,large?5_000_000:3_000_000);if(!text)return [];
  if(large)text=(text.match(/<url>[^]*?<\/url>/g)||[]).slice(0,250).join('');
  if(!rss)return publicArticleLinks(text,url,source);
  const $=load(text,{xml:true}),rows:Candidate[]=[];
  if(!child&&source.name==='Reuters'){
   const maps=$('sitemap > loc').map((_,el)=>$(el).text().trim()).get().filter(u=>u.startsWith('https://www.reuters.com/arc/outboundfeeds/news-sitemap/')).slice(0,2);
   if(maps.length)return (await Promise.all(maps.map(u=>index(u,source,true,true)))).flat();
  }
  $('item,entry').slice(0,150).each((_,node)=>{
   const item=$(node),title=load(item.children('title').first().text()).text();
   const raw=item.children('link[rel="alternate"]').attr('href')||item.children('link').first().attr('href')||item.children('link').first().text()||item.children('guid').text();
   const link=detailFetchUrl(raw.trim(),source);
   if(link)rows.push({title,url:link,summary:publisherPreview(item.children('description,summary').first().text(),title)||publisherPreview(item.children('content\\:encoded,content').first().text(),title)});
  });
  $('url').slice(0,1000).each((_,node)=>{
   const item=$(node);
   const link=detailFetchUrl(item.children('loc').text().trim(),source);
   const title=load(item.find('news\\:title').first().text()).text().trim();
   const publishedAt=item.find('news\\:publication_date').first().text().trim();
   if(link&&title)rows.push({title,url:link,publishedAt});
  });
  return rows;
 }catch{return [];}
}
export async function publisherIndexes(source:NewsSource){
 const lists=[...(source.indexes||[]),...(source.listings||[])];
 return (await Promise.all(lists.map(url=>indexes.load(source.name+'|'+url,()=>index(url,source,!source.listings?.includes(url)))))).flat();
}
export async function publisherMatch(source:NewsSource,title:string):Promise<Candidate|null>{
 const inputs=[...new Set([...(source.rss||[]),...(source.indexes||[])])].map(url=>({url,rss:true}));inputs.push({url:source.url,rss:false});
 const rows=await Promise.all(inputs.map(({url,rss})=>indexes.load(source.name+'|'+url,()=>index(url,source,rss))));
 const links=rows.flat();
 if(source.listings?.length&&!links.some(r=>r.summary&&headlineMatch(r.title,title))){
  links.push(...await publisherIndexes(source));
 }
 if(source.name==='Investing.com'&&!links.some(r=>r.summary&&headlineMatch(r.title,title))){
  const section=/stocks?|shares?|equities|autos?|earnings/i.test(title)?'stock-market-news':/gold|silver|oil|metals?/i.test(title)?'commodities-news':'forex-news';
  const base='https://www.investing.com/news/'+section;
  const extra=[base,base+'/2',base+'/3'].filter(u=>u!==source.url);
  links.push(...(await Promise.all(extra.map(u=>indexes.load(source.name+'|'+u,()=>index(u,source,false))))).flat());
 }
 const url=matchingArticle(links,title,source);
 if(!url)return null;
 return links.find(row=>row.url===url&&row.summary&&headlineMatch(row.title,title))||{title,url};
}

// The publisher is the only source of text, including on the fallback path.
async function directPreview(item:NewsArticle,source:NewsSource,timeout:number){
 const url=detailFetchUrl(item.url,source);
 if(!url)return null;
 try{
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(timeout),next:{revalidate:1800},headers:{Accept:'text/html,application/xhtml+xml'}});
  if(!response.ok||!response.headers.get('content-type')?.includes('html'))return null;
  const html=await readNewsBody(response,2_500_000);
  if(!html)return null;
  const $=load(html);
  const headings=[$('h1').first().text(),$('meta[property="og:title"]').attr('content')||''].filter(Boolean);
  if(headings.length&&!headings.some(h=>headlineMatch(h,item.title)))return null;
  const meta=$('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').toArray()
    .map(el=>publisherPreview($(el).attr('content')||'',item.title)).filter((v):v is string=>!!v).sort((a,b)=>b.length-a.length);
  return meta[0]||publicArticleParagraphs(html,$,item.title).map(p=>previewText(p,item.title)).find(Boolean)||null;
 }catch{return null;}
}
export async function readableArticles(groups:NewsArticle[][],sources:NewsSource[],end:number){
 const ready:NewsArticle[]=[];
 const pending=groups.map((items,i)=>{
  const source=sources[i],missing:NewsArticle[]=[];
  for(const a of items){
   if(!source||source.name!==a.source||!detailFetchUrl(a.url,source))continue;
   if(previewText(a.summary,a.title))ready.push(a);
   else missing.push(a);
  }
  return {source,missing,priority:items.length===missing.length};
 }).sort((a,b)=>Number(b.priority)-Number(a.priority));
 // Round-robin across publishers first, then try additional articles.
 const queue=[0,1,2].flatMap(i=>pending.flatMap(p=>p.missing[i]?[{item:p.missing[i],source:p.source}]:[]));
 await mapLimited(queue,8,async({item,source})=>{
  const left=end-Date.now();if(left<300)return;
  const summary=await directPreview(item,source,Math.min(3000,left));
  if(summary)ready.push({...item,summary});
 });
 // Repeated boilerplate across different stories is not a useful preview.
 const unique=new Map<string,Set<string>>();
 for(const row of ready){
  const key=row.source+'|'+row.summary!.trim().toLowerCase();
  if(!unique.has(key))unique.set(key,new Set());
  unique.get(key)!.add(row.url);
 }
 return ready.filter(row=>unique.get(row.source+'|'+row.summary!.trim().toLowerCase())!.size===1);
}
