import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup} from '../server/premium.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
import {byId} from '../lib/instruments.mjs';
import {readFileSync} from 'node:fs';
test('H1 Forex preserves the original SL and TP',()=>{
 const t=Date.parse('2026-12-18T07:00:00Z')/1000;
 for(const [id,p] of [['EURUSD',.0001],['USDJPY',.01]]){
  const distances=[5,10,16,30].map(n=>{
   const bars=Array.from({length:14},(_,i)=>{
    const low=1+i*n*p/2,end=t-(13-i)*3600;
    return {low,high:low+n*p,close:low+n*p,open:low,end,time:end-3600,closed:true}
   });
   const s=setup(id,bars,t);
   const sl=Math.round((s.entry-s.sl)/p);
   assert.equal(sl,Math.max(12,Math.min(40,Math.ceil(1.75*s.atr/p))));
   assert.equal(Math.round((s.tp-s.entry)/p),Math.ceil(.7*Math.max(12,Math.min(40,Math.ceil(1.75*s.atr/p)))));
   return sl;
  });
  assert.equal(new Set(distances).size,4);
 }
});
test('Full Forex result text includes levels, source and resolution time',()=>{
 const row=JSON.parse(readFileSync('server/premium-dec-replay.json')).find(s=>s.market==='USDJPY'&&s.status==='cut');
 const label=goldenResultLabel(row,byId.USDJPY);
 for(const part of ['Signal','E:','TP:','SL:','H1','SIM','Selesai','Exit:'])assert.ok(label.includes(part),part);
 assert.doesNotMatch(readFileSync('components/terminal.tsx','utf8'),/label.text=text.split/);
});
test('Chart uses a single font for all signal lines without horizontal stretching',()=>{
 const layer=readFileSync('components/pine-drawing-layer.tsx','utf8');
 assert.match(layer,/const fontSize = golden \? 10/);
 assert.match(layer,/fontSize, fontWeight: 600/);
 assert.doesNotMatch(layer,/textLength=|spacingAndGlyphs/);
});
