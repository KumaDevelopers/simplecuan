import test from 'node:test';
import assert from 'node:assert/strict';
import {newsSources,newsSearchUrl,safeNewsLink,classifyNews,relevantNews,mergeNews,articleDate,previewText,detailFetchUrl,isGoogleNewsLink,mapLimited} from '../lib/market-news.mjs';
import {supportsGoldenMarket,verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {markets} from '../lib/instruments.mjs';
test('Golden supports Gold and every catalog crypto',()=>{
 assert.deepEqual([...verifiedGoldenMarkets],['XAUUSD',...markets.filter(m=>m.category==='Crypto').map(m=>m.id)]);
 assert.deepEqual(markets.filter(m=>supportsGoldenMarket(m.id)).map(m=>m.id).sort(),[...verifiedGoldenMarkets].sort());
 assert.equal(supportsGoldenMarket('xauusd'),false);
});
test('36 unique news sources and domain-specific fallback',()=>{
 assert.equal(newsSources.length,36);assert.equal(new Set(newsSources.map(s=>s.name)).size,36);assert.equal(new Set(newsSources.map(s=>s.domain)).size,36);
 for(const source of newsSources){const url=new URL(newsSearchUrl(source));assert.equal(url.hostname,'news.google.com');assert.ok(url.searchParams.get('q').includes('site:'+source.domain));}
});
test('Publisher links accepted only on approved domains; Google redirect allowed explicitly',()=>{
 const s=newsSources.find(s=>s.name==='CNBC Indonesia');
 assert.equal(safeNewsLink('https://www.cnbcindonesia.com/market/test?utm_source=a#h',s),'https://www.cnbcindonesia.com/market/test');
 assert.equal(safeNewsLink('https://cnbcindonesia.com.evil.example/test',s),null);
 assert.equal(safeNewsLink('javascript:alert(1)',s),null);
 assert.equal(safeNewsLink('https://news.google.com/rss/articles/abc',s),null);
 assert.equal(safeNewsLink('https://news.google.com/rss/articles/abc',s,true),'https://news.google.com/rss/articles/abc');
});
test('Focus categories retain gold, forex, crypto and macro headlines',()=>{
 assert.equal(classifyNews('Harga emas dunia naik'), 'Emas');
 assert.equal(classifyNews('Rupiah menguat terhadap dolar'), 'Forex');
 assert.equal(classifyNews('Bitcoin turun menjelang FOMC'), 'Kripto');
 assert.equal(classifyNews('The Fed cuts interest rates'), 'Makro');
 assert.equal(relevantNews('Hasil pertandingan sepak bola'),false);
});
test('Dedupes normalized headlines and URLs, sorts latest first, rejects fabricated dates',()=>{
 const first={title:'Bitcoin naik!',url:'https://a.test/1',publishedAt:'2026-12-13T01:00:00Z'};
 const second={title:'Bitcoin naik',url:'https://b.test/2',publishedAt:'2026-12-14T01:00:00Z'};
 const unknown={title:'Harga emas',url:'https://a.test/3',publishedAt:null};
 assert.deepEqual(mergeNews([unknown,first,second]),[second,unknown]);
 assert.equal(articleDate('invalid'),null);assert.equal(articleDate('2027-01-01',Date.parse('2026-12-14')),null);
});

test('Preview is limited to publisher content; empty and duplicate snippets are not invented',()=>{
 assert.equal(previewText('', 'Headline'),null);
 assert.equal(previewText('Harga emas naik saat investor menunggu keputusan Federal Reserve', 'Harga emas naik saat investor menunggu keputusan Federal Reserve'),null);
 assert.equal(previewText('Access denied. Enable JavaScript before continuing.'),null);
 const short='Harga emas naik saat investor menunggu keputusan Federal Reserve.';
 assert.equal(previewText(short),short);
 assert.equal(previewText('word '.repeat(50)).split(/\s+/).length,25);
 assert.ok(previewText('word '.repeat(50)).endsWith('…'));
});
test('Detail fetch uses registered hosts, no credentials or ports or unrestricted Google redirects',()=>{
 const s=newsSources.find(s=>s.name==='Kompas Money');
 assert.ok(detailFetchUrl('https://money.kompas.com/read/2026/12/14/123/news',s));
 assert.equal(detailFetchUrl('https://money.kompas.com:8443/read/news',s),null);
 assert.equal(detailFetchUrl('https://user@money.kompas.com/read/news',s),null);
 assert.equal(detailFetchUrl('https://evil.kompas.com/read/news',s),null);
 assert.equal(detailFetchUrl('https://127.0.0.1/read/news',s),null);
 assert.equal(detailFetchUrl('https://money.kompas.com/',s),null);
 assert.equal(isGoogleNewsLink('https://news.google.com/rss/articles/abc?oc=5'),true);
 assert.equal(isGoogleNewsLink('https://news.google.com/url?url=https://evil.test'),false);
 assert.equal(safeNewsLink('https://news.google.com/url?url=https://evil.test',s,true),null);
});
test('Large source collections are concurrency-limited without dropping source results',async()=>{
 let active=0,peak=0;
 const result=await mapLimited(newsSources,5,async s=>{active++;peak=Math.max(peak,active);await Promise.resolve();active--;return s.name;});
 assert.equal(result.length,36);assert.ok(peak<=5);assert.deepEqual(result,newsSources.map(s=>s.name));
});

test('headline matching ignores presentation punctuation but preserves facts and direction',async()=>{
 const {headlineMatch}=await import('../lib/market-news.mjs');
 assert.equal(headlineMatch('Harga Emas Naik 2,5%!', 'harga emas naik 2,5%'),true);
 assert.equal(headlineMatch('Harga emas naik 2,5%', 'Harga emas turun 2,5%'),false);
 assert.equal(headlineMatch('Harga emas naik 2,5%', 'Harga emas naik 25%'),false);
});
