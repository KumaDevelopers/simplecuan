import test from 'node:test';
import assert from 'node:assert/strict';
import {newsSources,newsSearchUrl,safeNewsLink,classifyNews,relevantNews,mergeNews,articleDate} from '../lib/market-news.mjs';
import {supportsGoldenMarket,verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {markets} from '../lib/instruments.mjs';
test('Only two verified markets are exposed; all other instruments remain unverified',()=>{
 assert.deepEqual([...verifiedGoldenMarkets],['XAUUSD','BTCUSDT']);
 assert.deepEqual(markets.filter(m=>supportsGoldenMarket(m.id)).map(m=>m.id).sort(),['BTCUSDT','XAUUSD']);
 assert.equal(supportsGoldenMarket('xauusd'),false);
});
test('Twelve unique news sources and domain-specific fallback',()=>{
 assert.equal(newsSources.length,12);assert.equal(new Set(newsSources.map(s=>s.name)).size,12);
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
