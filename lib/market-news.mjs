// Headlines and links only. Publishers retain the full article.
export const newsSources = [
 {name:'MIFX',domain:'mifx.com',topic:'Forex & emas',url:'https://mifx.com/news/category/Forex',query:'forex OR emas OR dolar'},
 {name:'Coinvestasi',domain:'coinvestasi.com',topic:'Kripto',url:'https://coinvestasi.com/berita',rss:['https://coinvestasi.com/feed/']},
 {name:'Indodax Academy',domain:'indodax.com/academy',topic:'Kripto',url:'https://indodax.com/academy/berita/',rss:['https://indodax.com/academy/feed/']},
 {name:'TokoNews',domain:'news.tokocrypto.com',topic:'Kripto',url:'https://news.tokocrypto.com/',rss:['https://news.tokocrypto.com/feed/']},
 {name:'CNBC Indonesia',domain:'cnbcindonesia.com',topic:'Makro',url:'https://www.cnbcindonesia.com/market',rss:['https://www.cnbcindonesia.com/market/rss/'],filter:true},
 {name:'Kontan',domain:'kontan.co.id',topic:'Makro',url:'https://investasi.kontan.co.id/',filter:true},
 {name:'Bisnis Indonesia',domain:'bisnis.com',topic:'Makro',url:'https://market.bisnis.com/',filter:true},
 {name:'ANTARA',domain:'antaranews.com',topic:'Makro',url:'https://www.antaranews.com/ekonomi',filter:true},
 {name:'Investing.com',domain:'investing.com',topic:'Forex & emas',url:'https://www.investing.com/news/forex-news',rss:['https://www.investing.com/rss/news_1.rss','https://www.investing.com/rss/news_11.rss'],english:true},
 {name:'FXStreet',domain:'fxstreet.com',topic:'Forex & emas',url:'https://www.fxstreet.com/news',rss:['https://www.fxstreet.com/rss'],english:true},
 {name:'CoinDesk',domain:'coindesk.com',topic:'Kripto',url:'https://www.coindesk.com/',rss:['https://www.coindesk.com/arc/outboundfeeds/rss/'],english:true},
 {name:'Cointelegraph',domain:'cointelegraph.com',topic:'Kripto',url:'https://cointelegraph.com/',rss:['https://cointelegraph.com/rss'],english:true},
];
const crypto=/\b(kripto|crypto\w*|bitcoin|ethereum|btc|eth|solana|xrp|altcoin\w*|blockchain|stablecoin\w*|token\w*)\b/i;
const gold=/\b(emas|gold|xauusd|bullion|precious metals?)\b/i;
const forex=/\b(forex|valas|rupiah|dolar|dollar|usd|eur|yen|sterling|currency|currencies|exchange rate|kurs)\b/i;
const macro=/\b(inflasi|inflation|fed|fomc|ecb|suku bunga|interest rate\w*|nfp|cpi|ppi|pce|bank sentral|central bank|treasur\w*|yield\w*|gdp|pdb|ekonomi|economy|moneter|monetary)\b/i;
export function classifyNews(title, fallback='Makro') {return crypto.test(title)?'Kripto':gold.test(title)?'Emas':forex.test(title)?'Forex':macro.test(title)?'Makro':fallback;}
export function relevantNews(title){return crypto.test(title)||gold.test(title)||forex.test(title)||macro.test(title);}
export function newsSearchUrl(source){const terms=source.query||(source.filter?'emas OR forex OR dolar OR rupiah OR inflasi OR bitcoin OR kripto':source.topic==='Kripto'?'bitcoin OR kripto OR crypto OR ethereum':'gold OR forex OR dollar OR inflation');const locale=source.english?['en-US','US','US:en']:['id','ID','ID:id'];return 'https://news.google.com/rss/search?'+new URLSearchParams({q:`site:${source.domain} (${terms}) when:30d`,hl:locale[0],gl:locale[1],ceid:locale[2]});}
export function safeNewsLink(value,source,allowGoogle=false){try{const url=new URL(value);const domain=source.domain.split('/')[0];if(url.protocol!=='https:'||url.username||url.password)return null;if(!(url.hostname===domain||url.hostname.endsWith('.'+domain)||(allowGoogle&&url.hostname==='news.google.com')))return null;url.hash='';if(url.hostname!=='news.google.com')for(const key of [...url.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/i.test(key))url.searchParams.delete(key);return url.href;}catch{return null;}}
export function normalizeHeadline(value){return String(value||'').replace(/\s+/g,' ').trim();}
export function articleDate(value,now=Date.now()){const t=Date.parse(value||'');return Number.isFinite(t)&&t<=now+300000?new Date(t).toISOString():null;}
export function mergeNews(items,limit=120){const seenUrl=new Set(),seenTitle=new Set();return [...items].sort((a,b)=>(Date.parse(b.publishedAt||'')||0)-(Date.parse(a.publishedAt||'')||0)).filter(item=>{const title=item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();if(!title||seenUrl.has(item.url)||seenTitle.has(title))return false;seenUrl.add(item.url);seenTitle.add(title);return true;}).slice(0,limit);}
