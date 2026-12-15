// Headline, limited publisher preview, and source link. Never store full articles.
export const newsSources = [
 {name:'MIFX',domain:'mifx.com',topic:'Forex & emas',url:'https://mifx.com/news/category/Forex',query:'forex OR emas OR dolar'},
 {name:'Coinvestasi',domain:'coinvestasi.com',topic:'Kripto',url:'https://coinvestasi.com/berita',rss:['https://coinvestasi.com/feed/']},
 {name:'Indodax Academy',domain:'indodax.com/academy',topic:'Kripto',url:'https://indodax.com/academy/berita/',rss:['https://indodax.com/academy/feed/']},
 {name:'TokoNews',domain:'news.tokocrypto.com',topic:'Kripto',url:'https://news.tokocrypto.com/',rss:['https://news.tokocrypto.com/feed/']},
 {name:'CNBC Indonesia',indexes:['https://www.cnbcindonesia.com/market/sitemap_news.xml'],domain:'cnbcindonesia.com',topic:'Makro',url:'https://www.cnbcindonesia.com/market',rss:['https://www.cnbcindonesia.com/market/rss/'],filter:true},
 {name:'Kontan',rss:['https://investasi.kontan.co.id/rss', 'https://internasional.kontan.co.id/rss', 'https://nasional.kontan.co.id/rss', 'https://keuangan.kontan.co.id/rss'],domain:'kontan.co.id',topic:'Makro',url:'https://investasi.kontan.co.id/',indexes:['https://investasi.kontan.co.id/news/sitemap.xml','https://internasional.kontan.co.id/news/sitemap.xml','https://nasional.kontan.co.id/news/sitemap.xml','https://keuangan.kontan.co.id/news/sitemap.xml'],filter:true},
 {name:'Bisnis Indonesia',domain:'bisnis.com',topic:'Makro',url:'https://market.bisnis.com/',filter:true},
 {name:'ANTARA',rss:['https://www.antaranews.com/rss/ekonomi-finansial.xml','https://www.antaranews.com/rss/ekonomi-bursa.xml','https://www.antaranews.com/rss/ekonomi-bisnis.xml'],domain:'antaranews.com',topic:'Makro',url:'https://www.antaranews.com/ekonomi',filter:true},
 {name:'Investing.com',listings:['https://www.investing.com/news/commodities-news', 'https://www.investing.com/news/stock-market-news'],domain:'investing.com',topic:'Forex & emas',url:'https://www.investing.com/news/forex-news',rss:['https://www.investing.com/rss/news_1.rss','https://www.investing.com/rss/news_11.rss','https://www.investing.com/rss/news_25.rss'],english:true},
 {name:'FXStreet',domain:'fxstreet.com',topic:'Forex & emas',url:'https://www.fxstreet.com/news',rss:['https://www.fxstreet.com/rss/news'],indexes:['https://www.fxstreet.com/google-sitemap-news.xml'],english:true},
 {name:'CoinDesk',domain:'coindesk.com',topic:'Kripto',url:'https://www.coindesk.com/',rss:['https://www.coindesk.com/arc/outboundfeeds/rss/'],english:true},
 {name:'Cointelegraph',domain:'cointelegraph.com',topic:'Kripto',url:'https://cointelegraph.com/',rss:['https://cointelegraph.com/rss'],english:true},
 {name:'detikFinance',indexes:['https://finance.detik.com/sitemap_news.xml'],domain:'detik.com',topic:'Makro',url:'https://finance.detik.com/',rss:['https://finance.detik.com/rss'],filter:true},
 {name:'Kompas Money',indexes:['https://money.kompas.com/sitemap-news-money.xml'],domain:'kompas.com',topic:'Makro',url:'https://money.kompas.com/',filter:true},
 {name:'Tempo',domain:'tempo.co',topic:'Makro',url:'https://www.tempo.co/ekonomi',filter:true},
 {name:'Liputan6',indexes:['https://www.liputan6.com/bisnis/sitemap-news.xml'],domain:'liputan6.com',topic:'Makro',url:'https://www.liputan6.com/bisnis',filter:true},
 {name:'Okezone',domain:'okezone.com',topic:'Makro',url:'https://economy.okezone.com/',filter:true},
 {name:'Republika',rss:['https://www.republika.co.id/rss/ekonomi'],domain:'republika.co.id',topic:'Makro',url:'https://ekonomi.republika.co.id/',filter:true},
 {name:'Bareksa',domain:'bareksa.com',topic:'Makro',url:'https://www.bareksa.com/berita',filter:true},
 {name:'Katadata',indexes:['https://katadata.co.id/sitemap/berita/sitemap_news.xml'],rss:['https://katadata.co.id/rss'],domain:'katadata.co.id',topic:'Makro',url:'https://katadata.co.id/finansial',filter:true},
 {name:'Reuters',domain:'reuters.com',topic:'Makro',url:'https://www.reuters.com/markets/',indexes:['https://www.reuters.com/arc/outboundfeeds/news-sitemap-index/?outputType=xml'],filter:true,english:true},
 {name:'CNBC',domain:'cnbc.com',topic:'Makro',url:'https://www.cnbc.com/markets/',rss:['https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114','https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362'],filter:true,english:true},
 {name:'Yahoo Finance',domain:'finance.yahoo.com',topic:'Makro',url:'https://finance.yahoo.com/',rss:['https://finance.yahoo.com/news/rssindex','https://finance.yahoo.com/rss/topstories'],filter:true,english:true},
 {name:'MarketWatch',domain:'marketwatch.com',topic:'Makro',url:'https://www.marketwatch.com/',rss:['https://feeds.content.dowjones.io/public/rss/mw_topstories','https://feeds.content.dowjones.io/public/rss/mw_marketpulse'],indexes:['https://www.marketwatch.com/mw_news_sitemap.xml'],filter:true,english:true},
 {name:'Kitco',indexes:['https://www.kitco.com/static-sitemaps/news.xml'],domain:'kitco.com',topic:'Forex & emas',url:'https://www.kitco.com/news',query:'gold OR bullion OR silver OR dollar',filter:true,english:true},
 {name:'FXEmpire',domain:'fxempire.com',topic:'Forex & emas',url:'https://www.fxempire.com/news',rss:['https://www.fxempire.com/api/v1/en/articles/rss/news','https://www.fxempire.com/api/v1/en/articles/rss/forecasts'],indexes:['https://www.fxempire.com/news_sitemap.xml'],filter:true,english:true},
 {name:'Federal Reserve',domain:'federalreserve.gov',topic:'Makro',url:'https://www.federalreserve.gov/newsevents.htm',rss:['https://www.federalreserve.gov/feeds/press_monetary.xml'],query:'monetary policy OR interest rates OR FOMC',english:true},
 {name:'ECB',rss:['https://www.ecb.europa.eu/rss/press.xml'],domain:'ecb.europa.eu',topic:'Makro',url:'https://www.ecb.europa.eu/press/html/index.en.html',query:'monetary policy OR inflation OR interest rates',english:true},
 {name:'Decrypt',indexes:['https://decrypt.co/news-sitemap.xml'],domain:'decrypt.co',topic:'Kripto',url:'https://decrypt.co/news',rss:['https://decrypt.co/feed'],filter:true,english:true},
 {name:'The Block',indexes:['https://www.theblock.co/sitemap_tbco_news.xml'],domain:'theblock.co',topic:'Kripto',url:'https://www.theblock.co/',rss:['https://www.theblock.co/rss.xml'],english:true},
 {name:'Bitcoin Magazine',domain:'bitcoinmagazine.com',topic:'Kripto',url:'https://bitcoinmagazine.com/',rss:['https://bitcoinmagazine.com/feed'],english:true},
 {name:'CryptoSlate',domain:'cryptoslate.com',topic:'Kripto',url:'https://cryptoslate.com/',rss:['https://cryptoslate.com/feed/'],english:true},
 {name:'BeInCrypto',indexes:['https://beincrypto.com/sitemaps/sitemap_news.xml'],domain:'beincrypto.com',topic:'Kripto',url:'https://beincrypto.com/',rss:['https://beincrypto.com/feed/'],english:true},
 {name:'CryptoPotato',domain:'cryptopotato.com',topic:'Kripto',url:'https://cryptopotato.com/',rss:['https://cryptopotato.com/feed/'],english:true},
 {name:'Bitcoin.com News',indexes:['https://news.bitcoin.com/news-sitemap.xml'],domain:'news.bitcoin.com',topic:'Kripto',url:'https://news.bitcoin.com/',rss:['https://news.bitcoin.com/feed/'],english:true},
 {name:'DL News',domain:'dlnews.com',topic:'Kripto',url:'https://www.dlnews.com/',rss:['https://www.dlnews.com/arc/outboundfeeds/rss/'],english:true},
];
const crypto=/\b(kripto|crypto\w*|bitcoin|ethereum|btc|eth|solana|xrp|altcoin\w*|blockchain|stablecoin\w*|token\w*)\b/i;
const gold=/\b(emas|gold|xauusd|bullion|precious metals?)\b/i;
const forex=/\b(forex|valas|rupiah|dolar|dollar|usd|eur|yen|sterling|currency|currencies|exchange rate|kurs)\b/i;
const macro=/\b(stock[- ]market|jobless claims|bond yields?|consumer prices?|central banks?|nonfarm payrolls?|monetary policy|inflasi|inflation|fed|fomc|ecb|suku bunga|interest rate\w*|nfp|cpi|ppi|pce|bank sentral|central bank|treasur\w*|yield\w*|gdp|pdb|ekonomi|economy|moneter|monetary)\b/i;
export function classifyNews(title, fallback='Makro') {return crypto.test(title)?'Kripto':gold.test(title)?'Emas':forex.test(title)?'Forex':macro.test(title)?'Makro':fallback;}
export function relevantNews(title){return crypto.test(title)||gold.test(title)||forex.test(title)||macro.test(title);}
export function newsSearchUrl(source){const terms=source.query||(source.filter?(source.english?'gold OR forex OR dollar OR inflation OR bitcoin OR crypto':'emas OR forex OR dolar OR rupiah OR inflasi OR bitcoin OR kripto'):source.topic==='Kripto'?'bitcoin OR kripto OR crypto OR ethereum':'gold OR forex OR dollar OR inflation');const locale=source.english?['en-US','US','US:en']:['id','ID','ID:id'];return 'https://news.google.com/rss/search?'+new URLSearchParams({q:`site:${source.domain} (${terms}) when:7d`,hl:locale[0],gl:locale[1],ceid:locale[2]});}
export function safeNewsLink(value,source,allowGoogle=false){try{const url=new URL(value);const domain=source.domain.split('/')[0];if(url.protocol!=='https:'||url.username||url.password||url.port)return null;if(!(url.hostname===domain||url.hostname.endsWith('.'+domain)||(allowGoogle&&isGoogleNewsLink(url.href))))return null;url.hash='';if(url.hostname!=='news.google.com')for(const key of [...url.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/i.test(key)||(domain==='marketwatch.com'&&key==='mod'))url.searchParams.delete(key);return url.href;}catch{return null;}}
export function normalizeHeadline(value){return String(value||'').replace(/\s+/g,' ').trim();}
export function articleDate(value,now=Date.now()){const t=Date.parse(value||'');return Number.isFinite(t)&&t<=now+300000?new Date(t).toISOString():null;}
export function mergeNews(items,limit=120){const seenUrl=new Set(),seenTitle=new Set();return [...items].sort((a,b)=>(Date.parse(b.publishedAt||'')||0)-(Date.parse(a.publishedAt||'')||0)).filter(item=>{const title=item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();if(!title||seenUrl.has(item.url)||seenTitle.has(title))return false;seenUrl.add(item.url);seenTitle.add(title);return true;}).slice(0,limit);}

// Limited publisher-supplied excerpt, not a generated interpretation.
export function previewText(value,title='') {
 const text=normalizeHeadline(value).replace(/\s*(?:The post .+? appeared first on .+|Read more(?: at .*)?|Continue reading(?: .*)?|Baca selengkapnya(?: .*)?|Selengkapnya)\s*$/i,'').trim();
 if(/^(?:The Federal Reserve Board of Governors in Washington DC|European Central Bank|The European Central Bank \(ECB\) is the central bank|Latest news and analysis|Your browser is not supported|We use cookies|This website uses cookies|Sorry, this page|You do not have permission|Please enable (?:cookies|JavaScript)|Log in to (?:read|continue)|Sign up for (?:our|the) newsletter)/i.test(text))return null;
 if(/^(?:thank you,? .{0,65}for (?:the|your) (?:kind )?introduction|good (?:afternoon|morning),? everyone|welcome to (?:our|the) website)/i.test(text))return null;
 if(!text||text.length<35||(text.toLowerCase()===normalizeHeadline(title).toLowerCase()||headlineMatch(text,title))||/^(?:read more|continue reading|baca selengkapnya|access denied|just a moment|enable javascript|subscribe to|please enable|checking your browser|verify you are human|sign in to continue|captcha|cookie consent|cloudflare|attention required|request blocked|not found|page not found)/i.test(text))return null;
 const words=text.split(/\s+/u);
 if(words.length>25)return words.slice(0,25).join(' ').replace(/[,;:]+$/,'')+'…';
 return text.length>280?text.slice(0,277).trimEnd()+'…':text;
}
// Restrict on-demand outbound fetches to registered publisher hosts, never arbitrary URLs.
export function detailFetchUrl(value,source) {
 const safe=safeNewsLink(value,source);if(!safe)return null;
 const u=new URL(safe),domain=source.domain.split('/')[0];
 const hosts=new Set([domain,'www.'+domain,new URL(source.url).hostname,...[...(source.rss||[]),...(source.indexes||[])].map(r=>new URL(r).hostname)]);
 if((source.name==='Federal Reserve'&&!/^\/(?:newsevents\/(?:speech|testimony|pressreleases)|monetarypolicy|publications)\//.test(u.pathname))||/^\/(?:category|tag|author|tags|topics|authors)\//i.test(u.pathname))return null;
 if(!hosts.has(u.hostname)||u.pathname==='/'||u.href.length>2048)return null;
 return u.href;
}
export function isGoogleNewsLink(value) {try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='news.google.com'&&!u.port&&!u.username&&!u.password&&/^\/(?:rss\/)?articles\/[a-zA-Z0-9_-]+\/?$/.test(u.pathname);}catch{return false;}}
// Limit concurrent publisher requests; errors from one outlet do not suppress other outlets.
export async function mapLimited(items,concurrency,fn) {
 const result=new Array(items.length);let cursor=0;
 await Promise.all(Array.from({length:Math.min(items.length,Math.max(1,concurrency))},async()=>{while(cursor<items.length){const i=cursor++;result[i]=await fn(items[i]);}}));
 return result;
}

// Only use publisher-supplied descriptions/abstracts here, not full article bodies.
export function extendedPreviewText(value,title=''){
 const text=normalizeHeadline(value).replace(/\s*(?:The post .+? appeared first on .+|Read more(?: at .*)?|Continue reading(?: .*)?|Baca selengkapnya(?: .*)?|Selengkapnya)\s*$/i,'').trim();
 if(!previewText(text,title))return null;
 const words=text.split(/\s+/u);
 const limited=words.slice(0,100).join(' ');
 if(limited.length>800||words.length>100)return limited.slice(0,797).replace(/\s+\S*$/,'').replace(/[,;:]+$/,'')+'…';
 return limited;
}

// Ignore punctuation and capitalization, not numbers, qualifiers or words.
export function headlineMatch(left,right){
 const key=value=>normalizeHeadline(value).normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').replace(/\s+(?:by\s+|[-|–—]\s*)(?:investing\.com|fxstreet|fxempire|marketwatch|reuters|yahoo finance|cnbc|detikfinance|bitcoin magazine|kontan(?:\.co\.id)?)\s*$/i,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const a=key(left),b=key(right);return a.length>=15&&a===b;
}
