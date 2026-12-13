import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { themeBootstrap, applySiteTheme } from '../lib/site-theme.mjs';

function browser({cookie = '', legacy = null, protocol = 'https:', blocked = false} = {}) {
  const document = {documentElement: {dataset: {}}};
  let written = '', event = '';
  Object.defineProperty(document, 'cookie', {
    get() { if (blocked) throw Error('blocked'); return cookie; },
    set(value) { if (blocked) throw Error('blocked'); written = value; cookie = value.split(';')[0]; },
  });
  const context = {document, location: {protocol}, localStorage: {getItem:()=>legacy,removeItem:()=>{legacy=null;}},
    matchMedia:()=>({matches:true}), Event: class {constructor(type){this.type=type;}}, window:{dispatchEvent(e){event=e.type;}}};
  return {context, boot(){runInNewContext(themeBootstrap, context); return document.documentElement.dataset.scTheme;},
    change(theme){runInNewContext('('+applySiteTheme.toString()+')('+JSON.stringify(theme)+')',context);},
    get written(){return written;},get event(){return event;},get cookie(){return cookie;},get legacy(){return legacy;}};
}
test('first visit is light even on a dark operating system',()=>{assert.equal(browser().boot(),'light');});
test('explicit dark and light cookies restore across routes and reloads',()=>{
  for(const theme of ['dark','light']) assert.equal(browser({cookie:'session=example; simplecuan_theme='+theme+'; other=1'}).boot(),theme);
});
test('theme selection persists for one year and notifies mounted UI',()=>{
  const b=browser();b.boot();b.change('dark');assert.equal(b.context.document.documentElement.dataset.scTheme,'dark');
  assert.equal(b.written,'simplecuan_theme=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  assert.equal(b.event,'simplecuan:theme-change');assert.equal(browser({cookie:b.cookie}).boot(),'dark');
  b.change('light');assert.equal(browser({cookie:b.cookie}).boot(),'light');
});
test('legacy explicit preference migrates, cookie overrides old preference',()=>{
  const b=browser({legacy:'dark'});assert.equal(b.boot(),'dark');assert.equal(b.legacy,null);assert.match(b.written,/simplecuan_theme=dark/);
  assert.equal(browser({cookie:'simplecuan_theme=light',legacy:'dark'}).boot(),'light');
});
test('invalid values are ignored; blocked cookies do not break the toggle',()=>{
  const b=browser({cookie:'simplecuan_theme=other'});assert.equal(b.boot(),'light');b.change('other');assert.equal(b.written,'');
  const blocked=browser({blocked:true});assert.equal(blocked.boot(),'light');blocked.change('dark');assert.equal(blocked.context.document.documentElement.dataset.scTheme,'dark');
});
test('local development cookies omit Secure on HTTP',()=>{const b=browser({protocol:'http:'});b.change('dark');assert.doesNotMatch(b.written,/Secure/);});
