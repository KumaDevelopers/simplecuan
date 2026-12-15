import {load,type CheerioAPI} from 'cheerio';
import {extendedPreviewText,headlineMatch} from '../lib/market-news.mjs';

// Limit response bodies before parsing. No article body is returned to the browser.
export async function readNewsBody(response:Response,limit:number):Promise<string|null>{
 if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel().catch(()=>{});return null;}
 if(!response.body)return null;
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,body='';
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null;}body+=decoder.decode(value,{stream:true});}
  return body+decoder.decode();
 }finally{reader.releaseLock();}
}
export function publisherPreview(value:string,title:string):string|null{
 if(!value||value.length>500_000)return null;
 const $=load(value);$('script,style,noscript,iframe,img,svg,form,ul,ol').remove();
 $('p').each((_,el)=>{
  const p=$(el),text=p.text().trim();
  if(/^(?:this|the) post .+ (?:first )?appeared (?:first )?on /is.test(text)||p.find('a').toArray().some(a=>headlineMatch($(a).text(),title)&&p.text().length-$(a).text().length<35))p.remove();
 });
 // Preserve whitespace at paragraph boundaries; use text only, never render publisher HTML.
 $('p,div,br,li').each((_,el)=>{$(el).append(' ');});
 return extendedPreviewText($.root().text(),title);
}

// Publisher-specific article containers also cover Indonesian outlets that use divs,
// rather than a semantic <article>. Do not use whole-page text or hidden data.
export function publicArticleParagraphs(html:string,parsed?:CheerioAPI,title=''):string[]{
 const $=parsed??load(html);
 const matchingMain=!!title&&headlineMatch($('main h1').first().text()||$('h1').first().text(),title);
 let paywalled=false;
 function visit(value:unknown,depth=0){
  if(depth>6||!value||typeof value!=='object')return;
  if(Array.isArray(value)){for(const item of value.slice(0,40))visit(item,depth+1);return;}
  const record=value as Record<string,unknown>;
  if(record.isAccessibleForFree===false||record.isAccessibleForFree==='false')paywalled=true;
  for(const field of ['@graph','hasPart','mainEntity'])if(record[field])visit(record[field],depth+1);
 }
 $('script[type="application/ld+json"]').each((_,el)=>{try{visit(JSON.parse($(el).text()));}catch{}});
 if(paywalled||$('[class*="paywall"],[id*="paywall"],[class*="subscriber-only"],[data-paywall]:not([data-paywall="false"]),[class*="premium-content"],[data-testid*="paywall"]').length)return [];
 $('script,style,noscript,iframe,nav,aside,footer,form,figure,header,[hidden],[aria-hidden="true"],[style*="display:none"],[style*="display: none"],[style*="visibility:hidden"],.related,.related-articles,.read__related,.baca-juga,.advertisement,.ads,.social-share,.share,.comments,[class*="recommended"],[class*="related-news"],.read__credit,.author,.byline,.article-author,.article-tags,.tags,.caption,.newsletter,.subscription,.breadcrumbs,.breadcrumb,.read__social,.read__ads,.detail__related,.detail__credit').remove();
 const selectors=['.tmpt-desk-kon','.box-det-desk-2','.post-content-section','#post-content-section','[class*="article_WYSIWYG"]','.read__content','.read__content__text','.read__content-text','.read-content','.detail-content','.detail_content','.detail__content','.detail-text','.news-detail-content','.news-detail','.post__content','.post-entry','.td-post-content','.tdb-block-inner','.article-content-body','.articleBody','.article__body-content','.article-detail-content','.article-detail__content','.article-main','.story__body','.story-body__inner','.body-content','.articleContent','.article_text','.news_detail','.content-detail','.news-body','.entry__content','.content__article','.article__content-body','.article-content-wrapper','.article-body-content','.ArticleBody-articleBody','.ArticleBodyWrapper','.field--name-body','.detail__body-text','.detail__body','.article__body','.article-body','.article-content','.article__content','.article-text','.article__text','.entry-content','.post-content','.post-body','.content-article','.news-content','.story-body','.story-content','[itemprop="articleBody"]','[data-testid="article-body"]','[data-testid="article-content"]','[data-module="ArticleBody"]','article'];
 if(matchingMain)selectors.push('main');
 let best:string[]=[];let bestScore=0;const scanned=new Set<unknown>();
 for(const selector of selectors){
  $(selector).slice(0,4).each((_,container)=>{
   if(scanned.has(container))return;scanned.add(container);
   const found:string[]=[],seen=new Set<string>();
   $(container).find('p,li,tr').each((_,el)=>{
    if($(el).parents('li,tr').length||$(el).find('p,li,tr').length)return;
    const raw=$(el).is('tr')?$(el).find('th,td').map((_,cell)=>$(cell).text()).get().join(' · '):$(el).text();
    const text=raw.replace(/\s+/g,' ').trim();
    if(text.length<($(el).is('li,tr')?12:25)||text.length>3500||seen.has(text)||/^(?:baca juga|read also|advertisement|iklan|related|simak juga|baca selengkapnya|subscribe|sign up|daftar sekarang|ikuti kami|follow us|sumber:|editor:|penulis:|reporter:|copyright|all rights reserved|artikel ini telah tayang)/i.test(text))return;
    if($(el).find('a').text().length>text.length*.65)return;
    seen.add(text);found.push(text);
   });
   const limited=found.slice(0,35),score=limited.reduce((n,p)=>n+Math.min(p.length,700),0);
   if(score>bestScore){bestScore=score;best=limited;}
  });
 }
 return best;
}
