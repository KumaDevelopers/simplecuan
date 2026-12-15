import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const routes = {'/sinyal':'sinyal','/kalender-ekonomi':'kalender','/prediksi-news':'prediksi','/kalkulator-forex':'kalkulator','/tentang':'tentang','/privasi':'privasi'};
test('sitemap lists eight canonical public paths only',()=>{
 const urls=[...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 assert.deepEqual(urls,['/',...Object.keys(routes),'/paket'].map(p=>'https://simplecuanid.com'+p));
 assert.equal(new Set(urls).size,8);
});
for (const [route,key] of Object.entries(routes)) test('public route '+route+' renders real feature with page metadata',()=>{
 const source=read('app'+route+'/page.tsx');
 assert.ok(source.includes(`featureMetadata('${key}')`));assert.ok(source.includes(`pageKey="${key}"`));
 assert.ok(read('lib/public-pages.ts').includes(`path: '${route}'`));
});
test('public SEO includes unique canonical, social metadata and breadcrumb',()=>{
 const s=read('lib/public-page-seo.ts');for(const token of ['canonical: page.path','description','openGraph','twitter','BreadcrumbList'])assert.ok(s.includes(token));
 assert.ok(read('components/sc-public-feature.tsx').includes('breadcrumbSchema(pageKey)'));
});
test('existing calendar, public signals, public prediction and calculator are reused',()=>{
 const s=read('components/sc-public-feature.tsx');for(const t of ['<Calendar/>','<FreeSignals admin={false}/>','<Predictions user={null}/>','<ForexCalculator/>'])assert.ok(s.includes(t));
 const home=read('components/sc-home.tsx');for(const t of ['export function Calendar','export function Predictions','export function FreeSignals','/api/prediksi?scope=public','<PublicLinks/>'])assert.ok(home.includes(t));
});
test('navigation uses actual paths; private navigation retained',()=>{
 const s=read('components/sc-public-header.tsx');assert.ok(s.includes('publicPages.find'));assert.ok(s.includes("active?'/portal/'+id"));assert.ok(read('components/sc-home.tsx').includes('href="/sinyal"'));
});
test('privacy of member and admin routes preserved',()=>{
 for(const file of ['app/admin/page.tsx','app/chart/page.tsx','app/masuk/page.tsx','app/portal/layout.tsx','app/checkout/page.tsx'])assert.match(read(file),/index:\s*false/,file);
 assert.match(read('app/page.tsx'),/pageSession\(\)/);
 assert.match(read('app/api/prediksi/route.ts'),/searchParams\.get\("scope"\) === "public"/);
});
test('stable favicon and original social image remain in root metadata',()=>{
 const s=read('app/layout.tsx');assert.ok(s.includes('/favicon.ico'));assert.ok(s.includes('/simplecuan-icon.png'));assert.ok(read('lib/site-seo.ts').includes('/og-simplecuan.jpg'));assert.ok(read('app/page.tsx').includes("'@type': 'WebSite'"));
});
