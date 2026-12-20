import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('news filter panel combines source, text, period and category with accessible labels',()=>{
 const ui=read('components/sc-market-news.tsx');
 for(const name of ['sc-news-filter-panel','sc-news-filter-fields','sc-news-period-grid','sc-news-category-grid','Pilih tanggal berita WIB','Reset filter','sc-news-results-head'])assert.ok(ui.includes(name));
 assert.match(ui,/function resetFilters\(\)\{setSource\(''\);setQuery\(''\);setCategory\('Semua'\);setDateMode\('all'\);setPickedDate\(''\);setPage\(0\)/);
 assert.match(ui,/setAvailableSources\(data.sources\)/);
 assert.match(ui,/URLSearchParams\(\{source,category,q:query,page:String\(page\),date\}\)/);
 assert.match(ui,/feed.total.toLocaleString/);
});
test('responsive news layout uses container width and minimum touch sizes',()=>{
 const css=read('app/portal.css');
 assert.match(css,/\.sc-portal \.sc-news-page\{[^}]*container-type:inline-size/);
 assert.match(css,/@container \(max-width:540px\)\{[\s\S]*?\.sc-news-period-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@container \(max-width:760px\)\{\s*\.sc-news-page \.sc-news-list\{grid-template-columns:1fr/);
 assert.match(css,/\.sc-portal \.sc-news-category-grid>button\{[^}]*min-height:44px/);
 assert.doesNotMatch(css,/\.sc-news-date-custom\{/);
});
