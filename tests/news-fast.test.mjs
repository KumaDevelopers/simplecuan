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
