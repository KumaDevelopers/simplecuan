import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const read=p=>readFileSync(p,'utf8');
function compile(path,mocks={}){
 const source=ts.transpileModule(read(path),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const load=createRequire(new URL('../'+path,import.meta.url)),exports={};
 new Function('exports','require',source)(exports,name=>mocks[name]??load(name));
 return exports;
}
import {newsSources} from '../lib/market-news.mjs';
const cache=compile('lib/news-cache.ts');
// Minimal parser mock for route/cache tests. Real Cheerio fixtures are tested below.
const emptyParser={load:()=>()=>({first:()=>({attr:()=>undefined}),each:()=>{}})};
const noResolver={findPublisherArticle:async()=>null,matchingArticle:()=>null,publicArticleLinks:()=>[]};
test('parallel requests share work, hot lookup is synchronous and failures can retry',async()=>{
 const c=cache.newsCache(2,()=>1000);
 let n=0;
 const fn=async()=>++n;
 assert.deepEqual(await Promise.all([c.load('a',fn),c.load('a',fn)]),[1,1]);
 assert.equal(c.peek('a'),1);
 await c.load('b',fn);await c.load('c',fn);assert.equal(c.peek('a'),undefined);
 await assert.rejects(c.load('d',async()=>{throw Error('offline')}));
 assert.equal(await c.load('d',fn),4);
});
test('archive returns before the background collector for all 36 sources',async()=>{
 let scheduled,ran=false;
 const {GET}=compile('app/api/kabar/route.ts',{
  'cheerio':emptyParser,'../../../server/news-resolve':noResolver,
  'next/server':{after:fn=>{scheduled=fn}},
  '../../../server/member-auth':{memberDenied:()=>null,database:()=>({})},
  '../../../server/editorial':{privateJson:v=>v},
  '../../../server/news-preview':{},
  '../../../server/news-archive':{archiveFeed:async()=>({due:true,totalArticles:2,sources:newsSources}),refreshNewsArchive:async()=>{ran=true}}
 });
 const feed=await GET({nextUrl:new URL('https://example.org')});
 assert.equal(feed.sources.length,36);
 assert.equal(feed.refreshing,true);assert.equal(ran,false);
 await scheduled();assert.equal(ran,true);
});
test('preview does not call AI or expose raw text, protected cache reuses work',async t=>{
 let denied=false,calls=0,ai=0;
 const old={...process.env};
 t.after(()=>{for(const k of ['OPENAI_API_KEY','OPENAI_NEWS_MODEL'])if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]});
 process.env.OPENAI_API_KEY='mock';process.env.OPENAI_NEWS_MODEL='mock';
 t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response('<article/>',{headers:{'Content-Type':'text/html'}})});
 const {GET}=compile('app/api/kabar/detail/route.ts',{
  'cheerio':emptyParser,'../../../../server/news-resolve':noResolver,
  '../../../../lib/news-cache':cache,
  '../../../../server/member-auth':{memberDenied:()=>denied?'denied':null},
  '../../../../server/editorial':{privateJson:v=>v},
  '../../../../server/news-summary':{generatedSummary:async()=>{ai++;return 'generated'}},
  '../../../../server/news-preview':{readNewsBody:async r=>r.text(),publisherPreview:()=>'test',publicArticleParagraphs:()=>['sample '.repeat(60)]}
 });
 const nextUrl=new URL('https://example.org/?source=MIFX&title=demo&url=https://mifx.com/news/abc&preview=1');
 const p=await GET({nextUrl});
 assert.equal(p.summary,'test');assert.equal(p.canGenerate,true);assert.equal(ai,0);assert.ok(!('context' in p));
 nextUrl.searchParams.delete('preview');
 await Promise.all([GET({nextUrl}),GET({nextUrl})]);
 assert.equal(calls,1);assert.equal(ai,1);
 denied=true;assert.equal(await GET({nextUrl}),'denied');
});


test('public body without metadata returns a bounded source excerpt without AI',async t=>{
 const body='Harga emas menguat setelah data ekonomi diterbitkan. Pelaku pasar memperhatikan perubahan dolar dan imbal hasil obligasi selama sesi perdagangan berlangsung.';
 t.mock.method(globalThis,'fetch',async()=>new Response('<article/>',{headers:{'Content-Type':'text/html'}}));
 const {GET}=compile('app/api/kabar/detail/route.ts',{
  'cheerio':emptyParser,'../../../../server/news-resolve':noResolver,
  '../../../../lib/news-cache':cache,'../../../../server/member-auth':{memberDenied:()=>null},
  '../../../../server/editorial':{privateJson:v=>v},'../../../../server/news-summary':{generatedSummary:async()=>null},
  '../../../../server/news-preview':{readNewsBody:async r=>r.text(),publisherPreview:()=>null,publicArticleParagraphs:()=>[body]}
 });
 const nextUrl=new URL('https://example.org/?source=MIFX&title=Harga%20emas%20hari%20ini&url=https://mifx.com/news/no-description&preview=1');
 const result=await GET({nextUrl});assert.equal(result.kind,'excerpt');assert.ok(body.startsWith(result.summary.replace(/…$/,'')));assert.ok(result.summary.split(/\s+/).length<=25);assert.ok(!('context' in result));
});

test('opaque Google link falls back to publisher index, and unapproved redirect is never fetched',async t=>{
 const requested=[];const original='https://news.google.com/rss/articles/opaque';const target='https://mifx.com/news/exact-match';
 t.mock.method(globalThis,'fetch',async url=>{requested.push(String(url));return String(url)===original?new Response('',{status:302,headers:{location:'https://evil.example/attack'}}):new Response('<article/>',{headers:{'Content-Type':'text/html'}})});
 const {GET}=compile('app/api/kabar/detail/route.ts',{
  'cheerio':emptyParser,'../../../../server/news-resolve':{...noResolver,findPublisherArticle:async()=>target},
  '../../../../lib/news-cache':cache,'../../../../server/member-auth':{memberDenied:()=>null},'../../../../server/editorial':{privateJson:v=>v},
  '../../../../server/news-summary':{generatedSummary:async()=>null},'../../../../server/news-preview':{readNewsBody:async r=>r.text(),publisherPreview:()=>null,publicArticleParagraphs:()=>['Harga emas menguat setelah laporan ekonomi terbaru diterbitkan oleh otoritas.']}
 });
 const nextUrl=new URL('https://example.org/?'+new URLSearchParams({source:'MIFX',title:'Harga emas menguat hari ini',url:original,preview:'1'}));
 const result=await GET({nextUrl});assert.equal(result.url,target);assert.equal(result.kind,'excerpt');assert.ok(!requested.includes('https://evil.example/attack'));
});

test('actual Cheerio extracts visible publisher paragraphs and rejects paywalled bodies',()=>{
 const {publicArticleParagraphs}=compile('server/news-preview.ts');
 const paragraph='Harga emas naik setelah rilis data ketenagakerjaan terbaru. Investor juga memantau kurs dolar AS.';
 assert.deepEqual(publicArticleParagraphs(`<div class="detail-content"><p>${paragraph}</p><aside><p>Artikel lain yang tidak relevan untuk berita yang sedang dibaca.</p></aside></div>`),[paragraph]);
 assert.deepEqual(publicArticleParagraphs(`<article data-paywall="true"><p>${paragraph}</p></article>`),[]);
 assert.deepEqual(publicArticleParagraphs(`<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script><article><p>${paragraph}</p></article>`),[]);
 assert.deepEqual(publicArticleParagraphs(`<main><h1>Harga emas naik hari ini</h1><p>${paragraph}</p></main>`,undefined,'Harga emas naik hari ini'),[paragraph]);
});

test('actual Cheerio recovers only exact, unambiguous and approved publisher links',()=>{
 const {publicArticleLinks,matchingArticle}=compile('server/news-resolve.ts',{'../lib/news-cache':cache,'./news-preview':{}});
 const source=newsSources.find(s=>s.name==='MIFX'),title='Harga emas naik menjelang rilis CPI';
 const rows=publicArticleLinks(`<a href="https://mifx.com/news/valid"><h3>Harga emas naik menjelang rilis CPI!</h3></a><a href="https://evil.example/x">${title}</a><a href="/news/other">Harga emas turun menjelang rilis CPI</a>`,source.url,source);
 assert.equal(matchingArticle(rows,title,source),'https://mifx.com/news/valid');
 assert.equal(matchingArticle([...rows,{title,url:'https://mifx.com/news/ambiguous'}],title,source),null);
});
