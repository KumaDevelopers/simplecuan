import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GOLDEN_RELEASE,goldenStrategyVersion,supportsGoldenSignalVersion,evaluateGoldenSignals} from '../lib/golden-engine.mjs';
test('Native heading and BTC strategy use the current release, preserving earlier records',()=>{
 assert.equal(GOLDEN_RELEASE,'4.6.25');
 assert.match(readFileSync('components/terminal.tsx','utf8'),/Native v\{GOLDEN_RELEASE\}/);
 assert.equal(goldenStrategyVersion('XAUUSD'),'4.6.16');
 assert.ok(supportsGoldenSignalVersion('4.6.16'));
 assert.ok(supportsGoldenSignalVersion(GOLDEN_RELEASE));
 const input=JSON.parse(readFileSync('tests/fixtures/trend/BTCUSDT-1797058586.json','utf8'));
 const report=evaluateGoldenSignals({...input,mode:'technical-replay',options:{trendGuard:true,expand:true,limitEntryOffsetPolicy:true,wibSessionPolicy:true,nonGoldProtection:true}});
 assert.equal(report.version,GOLDEN_RELEASE);
 assert.ok(report.signals.length && report.signals.every(s=>s.version===GOLDEN_RELEASE));
});
