import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GOLDEN_RELEASE,goldenStrategyVersion,supportsGoldenSignalVersion,evaluateGoldenSignals} from '../lib/golden-engine.mjs';
test('Native heading and BTC strategy use the current release, preserving earlier records',()=>{
 assert.equal(GOLDEN_RELEASE,'4.6.46');
 assert.match(readFileSync('components/terminal.tsx','utf8'),/Native v\{goldenStrategyVersion\(market.id\)\}/);
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.64');
 assert.ok(supportsGoldenSignalVersion('4.6.16'));
 assert.ok(supportsGoldenSignalVersion('4.6.25'));
 const input=JSON.parse(readFileSync('tests/fixtures/trend/BTCUSDT-1797058586.json','utf8'));
 const report=evaluateGoldenSignals({...input,mode:'technical-replay',options:{trendGuard:true,expand:true,limitEntryOffsetPolicy:true,wibSessionPolicy:true,nonGoldProtection:true}});
 assert.equal(report.version,'4.6.57');
 assert.ok(report.signals.length && report.signals.every(s=>s.version==='4.6.57'));
});
