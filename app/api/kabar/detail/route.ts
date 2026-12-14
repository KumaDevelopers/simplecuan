import {newsCache} from '../../../../lib/news-cache';
import {load} from 'cheerio';
import type {NextRequest} from 'next/server';
import {memberDenied} from '../../../../server/member-auth';
import {privateJson} from '../../../../server/editorial';
import {generatedSummary} from '../../../../server/news-summary';
import {readNewsBody,publisherPreview,publicArticleParagraphs} from '../../../../server/news-preview';
import {articleHighlights,articlePriceFacts} from '../../../../lib/news-context.mjs';
import {newsSources,detailFetchUrl,isGoogleNewsLink,safeNewsLink,type NewsSource} from '../../../../lib/market-news.mjs';

export const runtime='nodejs';
export const maxDuration=30;

// Google wrappers may return a direct HTTP redirect. Never follow arbitrary targets,
// execute Google scripts, decode private redirect protocols, or bypass publisher paywalls.
async function metadata(url:string,source:NewsSource,title:string):Promise<{summary:string|null;url:string;kind?:string;highlights?:string[];priceFacts?:string[];articleRead?:boolean;context?:string}>{
 const initial=url;let current:string|null=detailFetchUrl(url,source)||(isGoogleNewsLink(url)?url:null);
 if(!current)return {summary:null,url:initial};
 const signal=AbortSignal.timeout(8000);
 try{
  for(let hop=0;hop<4;hop++){
   const response:Response=await fetch(current,{redirect:'manual',signal,next:{revalidate:3600},headers:{Accept:'text/html,application/xhtml+xml'}});
   if([301,302,303,307,308].includes(response.status)){
    const location=response.headers.get('location');await response.body?.cancel().catch(()=>{});
    if(!location)break;
    const target:string=new URL(location,current).href;
    current=detailFetchUrl(target,source)||(isGoogleNewsLink(target)?target:null);
    if(!current)break;
    continue;
   }
   if(isGoogleNewsLink(current)){await response.body?.cancel().catch(()=>{});break;}
   if(!response.ok||!(response.headers.get('content-type')||'').includes('html')){await response.body?.cancel().catch(()=>{});break;}
   const html=await readNewsBody(response,3_000_000);if(!html)break;
   const $=load(html);
   const candidates=['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]','meta[itemprop="description"]'];
   const descriptions=candidates.map(selector=>$(selector).first().attr('content')||'');
   let paywalled=false;
   // Read only explicitly supplied abstract/description fields; never use JSON-LD articleBody.
   function visit(value:unknown,depth=0){
    if(depth>5||!value||typeof value!=='object')return;
    if(Array.isArray(value)){for(const item of value.slice(0,30))visit(item,depth+1);return;}
    const record=value as Record<string,unknown>;
    if(record.isAccessibleForFree===false||record.isAccessibleForFree==='false')paywalled=true;
    const types=Array.isArray(record['@type'])?record['@type']:[record['@type']];
    if(types.some(t=>typeof t==='string'&&/Article|BlogPosting/.test(t))){for(const field of ['abstract','description'])if(typeof record[field]==='string')descriptions.push(record[field]);}
    if(record['@graph'])visit(record['@graph'],depth+1);
   }
   $('script[type="application/ld+json"]').each((_,el)=>{try{visit(JSON.parse($(el).text()));}catch{}});
   const previews=descriptions.map(d=>publisherPreview(d,title)).filter((d):d is string=>!!d).sort((a,b)=>b.length-a.length);
   const summary=previews[0]||null;
   // Prefer a real paraphrase of publicly accessible article text. If AI is
   // not configured, return only a few short evidence snippets and context in UI.
   const paragraphs=paywalled?[]:publicArticleParagraphs(html);
   const context=paragraphs.join('\n').slice(0,14000);

   const priceFacts=articlePriceFacts(paragraphs);
   return {context,summary,url:current,kind:'publisher',priceFacts,highlights:priceFacts.length?[]:articleHighlights(paragraphs,summary||''),articleRead:context.length>=150||priceFacts.length>0};
  }
 }catch{/* Missing metadata is not a fabricated article. */}
 return {summary:null,url:initial};
}
const previews=newsCache<Awaited<ReturnType<typeof metadata>>>(128,v=>v.summary||v.articleRead?600000:30000);
const summaries=newsCache<string|null>(128,v=>v?600000:60000);
export async function GET(request:NextRequest){
 const denied=await memberDenied(request);if(denied)return denied;
 const params=request.nextUrl.searchParams;
 const source=newsSources.find(s=>s.name===params.get('source'));
 const url=params.get('url')||'',title=(params.get('title')||'').slice(0,240);
 if(!source||!url||url.length>2048||!safeNewsLink(url,source,true)||(!detailFetchUrl(url,source)&&!isGoogleNewsLink(url)))return privateJson({summary:null,url:null},400);
 const key=JSON.stringify([source.name,url,title]);
 const {context='',...preview}=await previews.load(key,()=>metadata(url,source,title));
 const canGenerate=!!(context.length>=300&&process.env.OPENAI_API_KEY?.trim()&&process.env.OPENAI_NEWS_MODEL?.trim());
 // Prefetches must never consume the AI budget or send article text to the client.
 if(params.get('preview')==='1')return privateJson({...preview,canGenerate});
 if(canGenerate){
  const current=preview.url;
  const generated=await summaries.load(key,()=>generatedSummary(current,title,source.name,context));
  if(generated)return privateJson({summary:generated,url:current,kind:'generated',articleRead:true});
 }
 return privateJson(preview);
}
