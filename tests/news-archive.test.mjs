import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NEWS_RETENTION_MS,NEWS_ARCHIVE_LIMIT,NEWS_SOURCE_LIMIT,NEWS_PAGE_SIZE,isRecentNews,headlineKey,newsQuery,newsDateWib,minNewsDateWib,selectedNewsDate} from '../lib/news-retention.mjs';
import {newsSources,newsSearchUrl} from '../lib/market-news.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('seven-day rolling publication cutoff, no undated or future articles',()=>{
 const now=Date.parse('2026-12-14T05:00:00Z');
 const article=t=>({publishedAt:new Date(t).toISOString()});
 assert.equal(isRecentNews(article(now),now),true);
 assert.equal(isRecentNews(article(now-NEWS_RETENTION_MS+1),now),true);
 assert.equal(isRecentNews(article(now-NEWS_RETENTION_MS),now),false);
 assert.equal(isRecentNews(article(now-NEWS_RETENTION_MS-1),now),false);
 assert.equal(isRecentNews(article(now+1),now),false);
 assert.equal(isRecentNews({publishedAt:null},now),false);
 assert.equal(isRecentNews({publishedAt:'invalid'},now),false);
});
test('10,000 item capacity, bounded collection, and 8 items per page',()=>{
 assert.equal(NEWS_ARCHIVE_LIMIT,10000);assert.equal(NEWS_PAGE_SIZE,8);assert.equal(NEWS_SOURCE_LIMIT,100);
 assert.equal(newsSources.length,36);
 for(const source of newsSources)assert.match(new URL(newsSearchUrl(source)).searchParams.get('q'),/when:7d/);
 const query=new URLSearchParams({page:'999999',source:'unknown',category:'invalid',q:'x'.repeat(300)});
 assert.deepEqual(newsQuery(query,newsSources),{page:0,source:'',category:'Semua',query:'x'.repeat(120),date:''});
 assert.equal(newsQuery(new URLSearchParams({page:'99999'}),newsSources).page,1249);
 assert.deepEqual(newsQuery(new URLSearchParams({page:'9',source:'Kompas Money',category:'Emas',q:'  Antam  '}),newsSources),{page:9,source:'Kompas Money',category:'Emas',query:'Antam',date:''});
});
test('date filter uses Jakarta calendar days and enforces available seven-day archive',()=>{
 const now=Date.parse('2026-12-20T00:45:00Z'); // 07:45 WIB
 assert.equal(newsDateWib(now),'2026-12-20');
 assert.equal(minNewsDateWib(now),'2026-12-13');
 assert.equal(selectedNewsDate('2026-12-20',now),'2026-12-20');
 assert.equal(selectedNewsDate('2026-12-19',now),'2026-12-19');
 assert.equal(selectedNewsDate('2026-12-13',now),'2026-12-13');
 for(const invalid of ['2026-12-12','2026-12-21','2026-02-30','2026-13-01','2026-12-2','not-a-date'])assert.equal(selectedNewsDate(invalid,now),'');
 assert.equal(newsDateWib(Date.parse('2026-12-19T17:00:00Z')),'2026-12-20');
});
test('same-source same-day headline variants deduplicate but a legitimate next-day article survives',()=>{
 const a={source:'MIFX',title:'Harga emas naik!',publishedAt:'2026-12-14T01:00:00Z'};
 assert.equal(headlineKey(a),headlineKey({...a,title:'Harga EMAS naik',publishedAt:'2026-12-14T04:00:00Z'}));
 assert.notEqual(headlineKey(a),headlineKey({...a,publishedAt:'2026-12-13T04:00:00Z'}));
 assert.notEqual(headlineKey(a),headlineKey({...a,source:'FXStreet'}));
});
test('archive persistence uses a shared lease, expiration deletion, upserts, deduplication and retention-aware server pagination',()=>{
 const server=read('server/news-archive.ts'),route=read('app/api/kabar/route.ts'),ui=read('components/sc-market-news.tsx'),sql=read('db/news-archive.sql');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS sc_market_news_archive/);assert.match(sql,/CREATE TABLE IF NOT EXISTS sc_market_news_refresh/);
 assert.match(server,/lease_until<=now\(\) AND \(next_refresh_at<=now\(\)/);assert.match(server,/length\(btrim\(summary\)\)>=35/);
 assert.match(server,/DELETE FROM sc_market_news_archive WHERE published_at<=now\(\)-interval '168 hours'/);
 assert.match(server,/ON CONFLICT\(article_key\) DO UPDATE/);assert.match(server,/PARTITION BY source,url/);
 assert.match(server,/OFFSET \$\{NEWS_ARCHIVE_LIMIT\}/);assert.match(server,/LIMIT \$\{NEWS_PAGE_SIZE\}/);
 assert.match(route,/archiveFeed\(sql,newsQuery/);assert.match(route,/if\(!isRecentNews\(\{publishedAt\}\)\)return/);
 assert.match(ui,/URLSearchParams\(\{source,category,q:query,page:String\(page\),date\}\)/);
 assert.match(ui,/Hari ini/);assert.match(ui,/Kemarin/);assert.match(ui,/Pilih tanggal berita WIB/);
 assert.match(server,/to_char\(published_at AT TIME ZONE 'Asia\/Jakarta'/);
 assert.match(ui,/setInterval/);assert.doesNotMatch(ui,/rows\.slice/);
});
test('shared navbar, dark promo badge and requested text removal',()=>{
 const page=read('components/sc-membership.tsx'),home=read('components/sc-home.tsx'),header=read('components/sc-public-header.tsx'),css=read('app/portal.css'),news=read('components/sc-market-news.tsx');
 assert.match(page,/<PublicHeader/);assert.match(home,/<PublicHeader/);assert.match(header,/Sinyal.*Kalender.*Prediksi News.*Kalkulator.*Member/);
 assert.doesNotMatch(page,/Ajukan akun baru|Belum memiliki akun\?|Akun baru dibuat oleh admin/);
 assert.doesNotMatch(news,/Penjelasan umum untuk memahami topik|Baca artikel asli untuk konteks angka dan kutipan/);
 assert.match(css,/\.sc-promo-tag,html\[data-sc-theme=dark\] \.sc \.sc-plan-discount\{background:#244737;color:#d4f5e1/);
});
