import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discountPercent,discountLabel,plans} from '../lib/membership.mjs';
import {newsContext,articleHighlights,articlePriceFacts} from '../lib/news-context.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('discount is derived from actual amounts, not a fixed rounded value',()=>{
 assert.deepEqual(plans.map(p=>discountLabel(p)),['66,67%','66,67%','66,67%']);
 assert.deepEqual(plans.map(p=>p.saved),[200000,500000,2000000]);
 assert.equal(discountLabel({price:50,original:200}),'75,00%');
 assert.equal(discountPercent({price:20,original:100}),80);
 const ui=read('components/sc-membership.tsx');assert.match(ui,/discountLabel\(plan\)/);assert.match(ui,/rupiah\(plan.saved\)/);assert.doesNotMatch(ui,/±67%/);
});
test('pricing and landing pages reuse the public header without a separate Beranda button',()=>{
 const page=read('components/sc-membership.tsx'),header=read('components/sc-public-header.tsx');
 assert.match(page,/<PublicHeader page="packages"/);assert.match(read('components/sc-home.tsx'),/<PublicHeader\/>/);assert.doesNotMatch(header,/sc-back|ArrowLeft|>Beranda</);assert.match(header,/<Brand/);assert.match(header,/<ThemeToggle/);
});
test('physical gold context explains retail/spot distinction without inventing quote',()=>{
 const context=newsContext('Harga emas Antam di Pegadaian','Emas');
 assert.equal(context.length,2);assert.match(context.join(' '),/XAUUSD/);assert.match(context.join(' '),/buyback/);assert.ok(context.join(' ').split(/\s+/).length>=75);
 assert.doesNotMatch(context.join(' '),/2\.533\.000/);
 assert.match(newsContext('CPI AS').join(' '),/konsensus/);
 assert.match(newsContext('Bitcoin').join(' '),/likuiditas/);
});
test('price list uses exact explicit weight/price pairs; ambiguous values are excluded',()=>{
 const rows=['Antam 0,5 gram: Rp1.320.000','2 gram · Rp 5.006.000','5 gram · Rp12.410.000','5 gram turun dari Rp 15.000.000 ke Rp 12.000.000','1 gram: Rp2.533.000 per gram','3 gram dan 4 gram: Rp8.000.000','Harga Rp 5.000.000 untuk 2 gram','2 gram: Rp 5.006.000'];
 assert.deepEqual(articlePriceFacts(rows),['Antam · 0,5 gram: Rp1.320.000','2 gram: Rp5.006.000','5 gram: Rp12.410.000']);
 assert.deepEqual(articlePriceFacts([]),[]);
});
test('short evidence snippets are grounded, deduplicated and bounded',()=>{
 const rows=['Harga awal pada laporan mencapai Rp 2.533.000 per gram.','Penerbit mencatat nilai transaksi Rp 5.006.000 pada sesi tersebut.','Baca juga: Harga Rp 17.000.000 untuk produk lain.','Sementara tingkat inflasi tercatat sebesar 3,2% pada November.','Kurs referensi tercatat sebesar Rp 16.000 per dolar.'];
 const facts=articleHighlights(rows,rows[0]);assert.ok(facts.length>=2);assert.ok(facts.length<=3);assert.ok(facts.join(' ').split(/\s+/).length<=24);assert.ok(facts.every(x=>rows.some(r=>r.includes(x))));assert.ok(!facts.some(x=>x.includes('17.000.000')||x.includes('2.533.000')));
 assert.deepEqual(articleHighlights(['Artikel ini tidak menyediakan angka apa pun.']),[]);
});
test('article pipeline handles public containers and paywalls, and separates context from article facts',()=>{
 const extraction=read('server/news-preview.ts'),route=read('app/api/kabar/detail/route.ts'),summary=read('server/news-summary.ts'),ui=read('components/sc-market-news.tsx');
 assert.match(extraction,/\.read__content/);assert.match(extraction,/isAccessibleForFree===false/);assert.match(extraction,/if\(paywalled\|\|/);assert.match(route,/publicArticleParagraphs\(html,\$,title\)/);assert.match(route,/articlePriceFacts\(paragraphs\)/);assert.match(route,/generatedSummary\(current,title,source.name,context\)/);assert.match(summary,/160–250 words/);assert.match(summary,/sc-news-v2/);assert.match(ui,/Konteks umum dan penjelasan/);assert.doesNotMatch(ui,/bukan informasi tambahan yang diklaim berasal dari artikel/);
});
test('portal has distinct scrollbar colors in both themes and keeps internal scrolling',()=>{
 const css=read('app/portal.css');assert.match(css,/data-sc-theme="light"\]:has\(\.sc\)\{--sc-scroll-thumb:#b4c8bc/);assert.match(css,/data-sc-theme="dark"\]:has\(\.sc\)\{--sc-scroll-thumb:#587364/);assert.match(css,/\.sc-portal-sidebar\{overflow-x:hidden/);assert.match(css,/\.sc-news-dialog-body\{overflow-y:auto/);
});
