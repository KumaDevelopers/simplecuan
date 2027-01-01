import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const ts=createRequire(import.meta.url)('typescript');
const root=new URL('../',import.meta.url);
function load(file,imports={}){
 const code=ts.transpileModule(readFileSync(new URL(file,root),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',code)(name=>{if(!(name in imports))throw Error('Unexpected import '+name);return imports[name]},module,module.exports);
 return module.exports;
}
const privateJson=(data,status=200)=>Response.json(data,{status});
const fail=(message,status=503)=>privateJson({error:message},status);
function fixture(role='member',origin=true){
 const calls=[];
 const sql=(parts,...values)=>{const text=parts.join('?');calls.push({text,values});if(text.includes('INSERT INTO sc_support_messages'))return Promise.resolve([{id:'3'}]);if(text.includes('FOR UPDATE'))return Promise.resolve([{username:'alice'}]);return Promise.resolve([]);};
 sql.transaction=queries=>Promise.all(queries);
 const identity=async()=>role?{role,username:role==='admin'?'admin':'alice'}:null;
 const support=load('server/support.ts',{'./member-auth':{identity,database:()=>sql},'./editorial':{fail},'./admin-auth':{sameOrigin:()=>origin}});
 const editorial={fail,privateJson,readInput:async req=>req.json()};
 const route=load('app/api/support/route.ts',{'../../../server/editorial':editorial,'../../../server/support':support});
 const image=load('app/api/support/image/route.ts',{'../../../../server/editorial':editorial,'../../../../server/support':support});
 return {calls,route,image,support};
}
function req(query='',body){const url='https://simplecuanid.com/api/support'+query;return Object.assign(new Request(url,body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),{nextUrl:new URL(url)});}

test('anonymous access blocked before database reads',async()=>{const f=fixture(null);assert.equal((await f.route.GET(req())).status,401);assert.equal((await f.image.GET(req('?id=1'))).status,401);assert.equal(f.calls.length,0);});
test('member cannot select another conversation',async()=>{const f=fixture();assert.equal((await f.route.GET(req('?username=bob'))).status,200);assert.equal(f.calls[0].values[0],'alice');assert.doesNotMatch(f.calls[0].text,/JOIN LATERAL/);});
test('member cannot spoof sender or destination on send',async()=>{const f=fixture();assert.equal((await f.route.POST(req('',{action:'send',username:'bob',sender:'admin',body:'halo'}))).status,201);const insert=f.calls.find(x=>x.text.includes('INSERT INTO sc_support_messages'));assert.equal(insert.values[0],'member');assert.equal(insert.values[3],'alice');assert.ok(insert.text.includes("interval '1 minute'"));});
test('cross-origin write rejected before database use',async()=>{const f=fixture('member',false);assert.equal((await f.route.POST(req('',{action:'send',body:'halo'}))).status,403);assert.equal(f.calls.length,0);});
test('admin sees inbox and can open a chosen member thread',async()=>{const f=fixture('admin');await f.route.GET(req());assert.match(f.calls[0].text,/JOIN LATERAL/);await f.route.GET(req('?username=bob'));assert.equal(f.calls[1].values[0],'bob');});
test('image route enforces ownership for member',async()=>{const f=fixture();assert.equal((await f.image.GET(req('?id=12'))).status,404);assert.deepEqual(f.calls[0].values,['12',false,'alice']);assert.match(f.calls[0].text,/username=/);});
test('reject invalid and oversized attachments; allow bounded JPEG header',()=>{const {support}=fixture();const sample=Buffer.from('ffd8ffc00008080001000101ffda0002ffd9','hex');assert.equal(support.supportImage(sample.toString('base64')),sample.toString('base64'));const big=Buffer.from(sample);big.writeUInt16BE(1601,7);assert.equal(support.supportImage(big.toString('base64')),null);assert.equal(support.supportImage('PHN2Zz4='),null);assert.equal(support.supportImage(Buffer.alloc(2097153).toString('base64')),null);});
test('empty messages, oversized text, invalid image and invalid cursor are rejected',async()=>{const f=fixture();for(const body of [{action:'send',body:'  '},{action:'send',body:'a'.repeat(3001)},{action:'send',body:'hello',image:'abc'}])assert.equal((await f.route.POST(req('',body))).status,400);assert.equal((await f.route.GET(req('?before=x'))).status,400);assert.equal(f.calls.length,0);});
test('read update targets only opposite sender within authenticated member thread',async()=>{const f=fixture();assert.equal((await f.route.POST(req('',{action:'read',username:'bob',id:'1'}))).status,200);assert.deepEqual(f.calls[0].values,['alice','member','1']);});
test('public prediction request ignores admin session and applies public-only filtering',async()=>{let identityCalls=0,params;const sql=async(parts,...values)=>{params=values;assert.match(parts.join('?'),/audience='public' AND deleted_at IS NULL/);return [{items:[]}];};const r=load('app/api/prediksi/route.ts',{'../../../server/member-auth':{database:()=>sql,identity:async()=>{identityCalls++;return {role:'admin'}}},'../../../server/editorial':{privateJson,fail},'../../../lib/public-market.mjs':{},'../../../lib/high-impact-news.mjs':{}});assert.equal((await r.GET(req('?scope=public'))).status,200);assert.equal(identityCalls,0);assert.deepEqual(params,[false,false,false,false,false]);});

// Test the entry screen with a tiny JSX/hook harness: no browser, API or database required.
test('member chooses direct support or WhatsApp before chat is mounted, and can return',()=>{
 const state=[];let cursor=0;
 const jsx=(type,props)=>({type,props});
 const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],value=>{state[i]=value}];},useRef:value=>({current:value}),useEffect(){} };
 const icons=new Proxy({}, {get:(_,name)=>String(name)});
 const code=ts.transpileModule(readFileSync(new URL('components/sc-support.tsx',root),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const module={exports:{}};
 const imports={'react':react,'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'Fragment'},'lucide-react':icons,'./sc-shared':{},'../app/support.css':{}};
 new Function('require','module','exports',code)(name=>{if(!(name in imports))throw Error('Unexpected import '+name);return imports[name]},module,module.exports);
 const SupportPage=module.exports.default,user={role:'member',username:'alice & bob'};
 const render=()=>{cursor=0;return SupportPage({user});};
 function all(node){if(Array.isArray(node))return node.flatMap(all);if(!node||typeof node!=='object')return [];return [node,...all(node.props?.children)];}
 function text(node){if(Array.isArray(node))return node.map(text).join(' ');if(typeof node==='string')return node;return text(node?.props?.children||[]);}
 let nodes=all(render());
 assert.equal(nodes.some(n=>typeof n.type==='function'&&n.type.name==='Conversation'),false);
 const direct=nodes.find(n=>n.type==='button'&&n.props.className==='sc-support-choice');
 const wa=nodes.find(n=>n.type==='a'&&n.props.className==='sc-support-choice');
 assert.match(text(direct),/Chat Langsung Ke Support/);assert.match(text(wa),/Chat Melalui WhatsApp/);
 const link=new URL(wa.props.href);assert.equal(link.hostname,'wa.me');assert.match(link.searchParams.get('text'),/Username: alice & bob/);assert.equal(wa.props.target,'_blank');assert.match(wa.props.rel,/noopener/);
 direct.props.onClick();nodes=all(render());
 const conversation=nodes.find(n=>typeof n.type==='function'&&n.type.name==='Conversation');assert.ok(conversation);assert.equal(conversation.props.username,user.username);assert.equal(nodes.some(n=>n.props?.className==='panel sc-support-options'),false);
 conversation.props.onBack();assert.ok(all(render()).some(n=>n.props?.className==='panel sc-support-options'));
 cursor=0;const admin=all(SupportPage({user:{role:'admin',username:'admin'}}));assert.ok(admin.some(n=>n.props?.className==='sc-support-inbox'));assert.equal(admin.some(n=>n.props?.className==='panel sc-support-options'),false);
});

test('2 MiB JPEG limit includes exactly the maximum and rejects one extra byte',()=>{const {support}=fixture();const sample=Buffer.from('ffd8ffc00008080001000101ffda0002ffd9','hex');const sized=n=>Buffer.concat([sample.subarray(0,-2),Buffer.alloc(n-sample.length),sample.subarray(-2)]).toString('base64');assert.equal(support.SUPPORT_IMAGE_LIMIT,2097152);assert.equal(support.supportImage(sized(2097152)),sized(2097152));assert.equal(support.supportImage(sized(2097153)),null);});
