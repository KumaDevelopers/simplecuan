import {load} from 'cheerio';
import type {NextRequest} from 'next/server';
import {memberDenied} from '../../../../server/member-auth';
import {privateJson} from '../../../../server/editorial';
import {generatedSummary} from '../../../../server/news-summary';
import {readNewsBody,publisherPreview} from '../../../../server/news-preview';
import {newsSources,detailFetchUrl,isGoogleNewsLink,safeNewsLink,type NewsSource} from '../../../../lib/market-news.mjs';

export const runtime='nodejs';
export const maxDuration=30;

// Google wrappers may return a direct HTTP redirect. Never follow arbitrary targets,
// execute Google scripts, decode private redirect protocols, or bypass publisher paywalls.
async function metadata(url:string,source:NewsSource,title:string):Promise<{summary:string|null;url:string;kind?:string}>{
 const initial=url;let current:string|null=detailFetchUrl(url,source)||(isGoogleNewsLink(url)?url:null);
 if(!current)return {summary:null,url:initial};
 const signal=AbortSignal.timeout(6500);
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
   const html=await readNewsBody(response,1_500_000);if(!html)break;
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
   // For an optional AI paraphrase, use visible, public article paragraphs only. No paywall bypass.
   if(!paywalled&&!$('[class*="paywall"],[id*="paywall"],[class*="subscriber-only"],[data-paywall]').length){
    $('script,style,noscript,iframe,nav,aside,footer,form,figure,[hidden],[aria-hidden="true"],[style*="display:none"],[style*="display: none"]').remove();
    const article=$('article').first();
    const context=article.find('p').map((_,el)=>$(el).text().replace(/\s+/g,' ').trim()).get().filter(p=>p.length>50).slice(0,14).join('\n').slice(0,8000);
    const generated=await generatedSummary(current,title,source.name,context.length>=(summary?.length||0)?context:summary||'');
    if(generated)return {summary:generated,url:current,kind:'generated'};
   }
   return {summary,url:current,kind:'publisher'};
  }
 }catch{/* Missing metadata is not a fabricated article. */}
 return {summary:null,url:initial};
}
export async function GET(request:NextRequest){
 const denied=await memberDenied(request);if(denied)return denied;
 const params=request.nextUrl.searchParams;
 const source=newsSources.find(s=>s.name===params.get('source'));
 const url=params.get('url')||'',title=(params.get('title')||'').slice(0,240);
 if(!source||!url||url.length>2048||!safeNewsLink(url,source,true)||(!detailFetchUrl(url,source)&&!isGoogleNewsLink(url)))return privateJson({summary:null,url:null},400);
 return privateJson(await metadata(url,source,title));
}
