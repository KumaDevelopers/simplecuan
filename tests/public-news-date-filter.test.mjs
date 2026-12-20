import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newsDateWib,newsQuery} from '../lib/news-retention.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public free signals keep current net but remove daily 50 pip target copy',()=>{
 const page=read('components/sc-golden-page.tsx');
 const block=page.slice(page.indexOf('export function PublicFeed()'),page.indexOf('type Basis='));
 assert.match(block,/Signal Market<\/p>/);
 assert.match(block,/feed\.net/);
 assert.doesNotMatch(block,/Target neto|Sisa|Target tercapai|50 pip/);
});
test('news pagination forwards date to database and retains seven-day age limit',()=>{
 const ui=read('components/sc-market-news.tsx');
 const server=read('server/news-archive.ts');
 assert.match(ui,/URLSearchParams\(\{source,category,q:query,page:String\(page\),date\}\)/);
 assert.match(server,/to_char\(published_at AT TIME ZONE 'Asia\/Jakarta','YYYY-MM-DD'\)=\$\{date\}/);
 assert.match(server,/published_at>now\(\)-interval '168 hours'/);
 const today=newsDateWib();
 const params=new URLSearchParams({date:today,page:'2'});
 assert.equal(newsQuery(params,[]).date,today);
 assert.equal(newsQuery(params,[]).page,2);
});
