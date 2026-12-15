import {newsCache} from '../../../../lib/news-cache';
import {load} from 'cheerio';
import {after,type NextRequest} from 'next/server';
import {database,memberDenied} from '../../../../server/member-auth';
import {privateJson} from '../../../../server/editorial';
import {generatedSummary} from '../../../../server/news-summary';
import {readNewsBody,publisherPreview,publicArticleParagraphs} from '../../../../server/news-preview';
import {publisherMatch,matchingArticle,publicArticleLinks} from '../../../../server/news-resolve';
import {articleHighlights,articlePriceFacts} from '../../../../lib/news-context.mjs';
import {newsSources,detailFetchUrl,isGoogleNewsLink,safeNewsLink,previewText,type NewsSource} from '../../../../lib/market-news.mjs';

export const runtime='nodejs';
export const maxDuration=30;
type Metadata={summary:string|null;url:string;kind?:string;highlights?:string[];priceFacts?:string[];articleRead?:boolean;context?:string};

// Use only explicit public redirects or links on the approved publisher host.
async function fetchArticle(url:string,source:NewsSource,title:string,signal:AbortSignal):Promise<Metadata>{
 let current:string|null=detailFetchUrl(url,source)||(isGoogleNewsLink(url)?url:null);
 try{
  for(let hop=0;current&&hop<4;hop++){
   const response:Response=await fetch(current,{redirect:'manual',signal,next:{revalidate:1800},headers:{Accept:'text/html,application/xhtml+xml','Accept-Language':source.english?'en-US,en;q=0.9':'id-ID,id;q=0.9,en;q=0.5'}});
   if([301,302,303,307,308].includes(response.status)){
    const location=response.headers.get('location');await response.body?.cancel().catch(()=>{});
    if(!location)break;
    const target:string=new URL(location,current).href;
    if(new URL(target).pathname===new URL(source.url).pathname)break;
    current=detailFetchUrl(target,source)||(isGoogleNewsLink(target)?target:null);
    continue;
   }
   if(!response.ok||!(response.headers.get('content-type')||'').includes('html')){await response.body?.cancel().catch(()=>{});break;}
   const html=await readNewsBody(response,2_500_000);if(!html)break;
   if(isGoogleNewsLink(current)){
    current=matchingArticle(publicArticleLinks(html,current,source),title,source);continue;
   }
   const $=load(html);
   const candidates=['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]','meta[property="twitter:description"]','meta[itemprop="description"]'];
   const descriptions=candidates.map(selector=>$(selector).first().attr('content')||'');
   let paywalled=false;
   function visit(value:unknown,depth=0){
    if(depth>6||!value||typeof value!=='object')return;
    if(Array.isArray(value)){for(const item of value.slice(0,40))visit(item,depth+1);return;}
    const record=value as Record<string,unknown>;
    if(record.isAccessibleForFree===false||record.isAccessibleForFree==='false')paywalled=true;
    const types=Array.isArray(record['@type'])?record['@type']:[record['@type']];
    if(types.some(t=>typeof t==='string'&&/Article|BlogPosting/.test(t))){for(const field of ['abstract','description'])if(typeof record[field]==='string')descriptions.push(record[field]);}
    for(const field of ['@graph','mainEntity','hasPart'])if(record[field])visit(record[field],depth+1);
   }
   $('script[type="application/ld+json"]').each((_,el)=>{try{visit(JSON.parse($(el).text()));}catch{}});
   const previews=descriptions.map(d=>publisherPreview(d,title)).filter((d):d is string=>!!d).sort((a,b)=>b.length-a.length);
   // Even without AI or metadata, give a short excerpt from visible article text.
   // Never return the full publisher body or hidden/paywalled article text.
   const paragraphs=paywalled?[]:publicArticleParagraphs(html,$,title);
   const context=paragraphs.join('\n').slice(0,14000);
   const lead=paragraphs.map(p=>previewText(p,title)).find(Boolean)||null;
   const preferLead=!!lead&&['Investing.com','Kontan','FXStreet'].includes(source.name);
   const summary=preferLead?lead:previews[0]||lead;
   const priceFacts=articlePriceFacts(paragraphs);
   return {context,summary,url:current,kind:preferLead?'excerpt':previews[0]?'publisher':lead?'excerpt':undefined,priceFacts,highlights:priceFacts.length||!summary?[]:articleHighlights(paragraphs,summary),articleRead:context.length>=150||priceFacts.length>0};
  }
 }catch{/* Timeout and blocked publishers retain the honest fallback. */}
 return {summary:null,url:current&&detailFetchUrl(current,source)||url};
}
async function metadata(url:string,source:NewsSource,title:string):Promise<Metadata>{
 if(!isGoogleNewsLink(url)){
  const article=await fetchArticle(url,source,title,AbortSignal.timeout(4800));
  if(article.summary)return article;
  // The archive may already contain a direct URL, even if the site rejects
  // article requests. Its publisher can still supply a public listing deck.
  const match=await publisherMatch(source,title);
  if(match?.summary&&match.url===detailFetchUrl(url,source))return {...article,summary:match.summary,kind:'publisher',url:match.url};
  return article;
 }
 // Google may return an opaque reader page instead of a redirect. Search the
 // publisher's configured public RSS/listing in parallel, by exact headline.
 const signal=AbortSignal.timeout(6500);
 const direct=fetchArticle(url,source,title,signal);
 const resolved=(async():Promise<Metadata>=>{
   const match=await publisherMatch(source,title);
   if(!match)return {summary:null,url};
   const article:Metadata=signal.aborted?{url:match.url,summary:null}:await fetchArticle(match.url,source,title,signal);
   return article.summary||!match.summary?article:{...article,summary:match.summary,kind:'publisher'};
 })();
 // Return the first usable result, without waiting for the other slow branch.
 try{return await Promise.any([direct,resolved].map(async task=>{const value=await task;if(!value.summary&&!value.articleRead)throw Error('No publisher text');return value;}));}
 catch{const values=await Promise.all([direct,resolved]);return values.find(v=>detailFetchUrl(v.url,source))||{summary:null,url};}
}
const previews=newsCache<Metadata>(128,v=>v.summary||v.articleRead?600000:15000);
const summaries=newsCache<string|null>(128,v=>v?600000:60000);
export async function GET(request:NextRequest){
 const denied=await memberDenied(request);if(denied)return denied;
 const params=request.nextUrl.searchParams;
 const source=newsSources.find(s=>s.name===params.get('source'));
 const url=params.get('url')||'',title=(params.get('title')||'').slice(0,240);
 if(!source||!url||url.length>2048||!safeNewsLink(url,source,true)||(!detailFetchUrl(url,source)&&!isGoogleNewsLink(url)))return privateJson({summary:null,url:null},400);
 const key=JSON.stringify([source.name,url,title]);
 const {context='',...preview}=await previews.load(key,async()=>{
  const value=await metadata(url,source,title);
  const text=value.summary,canonical=detailFetchUrl(value.url,source);
  // Save only server-extracted, bounded text for the exact archived record.
  // Never store generated output, the request body or a complete article.
  if(text&&canonical&&title&&process.env.DATABASE_URL){
   after(async()=>{
    try{
     const sql=database();if(!sql)return;
     await sql`UPDATE sc_market_news_archive SET summary=${text.slice(0,800)},url=${canonical}
       WHERE source=${source.name} AND title=${title} AND url=${url}
         AND published_at>now()-interval '168 hours' AND coalesce(summary,'')=''`;
    }catch{/* A temporary archive failure must not block reading. */}
   });
  }
  return value;
 },params.get('retry')==='1');
 const canGenerate=!!(context.length>=300&&process.env.OPENAI_API_KEY?.trim()&&process.env.OPENAI_NEWS_MODEL?.trim());
 if(params.get('preview')==='1')return privateJson({...preview,canGenerate});
 if(canGenerate){
  const current=preview.url;
  const generated=await summaries.load(key,()=>generatedSummary(current,title,source.name,context));
  if(generated)return privateJson({summary:generated,url:current,kind:'generated',articleRead:true});
 }
 return privateJson({...preview,canGenerate:false});
}
