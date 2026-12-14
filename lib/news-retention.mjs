export const NEWS_RETENTION_DAYS=7;
export const NEWS_RETENTION_MS=NEWS_RETENTION_DAYS*86400000;
export const NEWS_ARCHIVE_LIMIT=10_000;
export const NEWS_SOURCE_LIMIT=100;
export const NEWS_PAGE_SIZE=8;
export const NEWS_CATEGORIES=['Semua','Emas','Forex','Kripto','Makro'];
export function isRecentNews(article,now=Date.now()){
 const published=Date.parse(article?.publishedAt||'');
 return Number.isFinite(published)&&published<=now&&published>now-NEWS_RETENTION_MS;
}
export function headlineKey(article){
 return [article.source,article.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),article.publishedAt.slice(0,10)].join('\n');
}
export function newsQuery(params,sources){
 const rawPage=params.get('page')||'0';
 const page=/^\d{1,5}$/.test(rawPage)?Math.min(Number(rawPage),Math.ceil(NEWS_ARCHIVE_LIMIT/NEWS_PAGE_SIZE)-1):0;
 const requestedSource=params.get('source')||'',requestedCategory=params.get('category')||'Semua';
 return {page,source:sources.some(s=>s.name===requestedSource)?requestedSource:'',category:NEWS_CATEGORIES.includes(requestedCategory)?requestedCategory:'Semua',query:(params.get('q')||'').trim().slice(0,120)};
}
