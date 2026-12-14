// Run from project root. Pass diagnostic JSON files to audit other snapshots.
// Gold carries the same checkpoint as the UI. BTC is rebuilt on each scan:
// retain the first observed issuance and update matching IDs only.
import {readFileSync,readdirSync} from 'node:fs';
import {evaluateGoldenSignals, summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {goldenWibDay as day} from '../lib/golden-daily.mjs';
const mode='technical-replay';
const options={goldFlexibleRoutes:true,btcFlexibleRoutes:true,limitEntryOffsetPolicy:true,
  goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,
  goldH1ReverseOnActivation:true,nonGoldProtection:true,goldAdaptiveDirection:true,wibSessionPolicy:true};
function stats(rows){
 const {totalSignals,closed,wins,losses,flat,winRate,netR,takeProfits,stopLosses,cutLosses,cutProfits,cancelled,unresolved,active,pending,expired}=summarizeGoldenSignals(rows,mode);
 return {totalSignals,closed,wins,losses,flat,winRate:closed?winRate:null,netR,takeProfits,stopLosses,cutLosses,cutProfits,cancelled,unresolved,active,pending,expired};
}
const files=process.argv.slice(2);
if(!files.length)for(const f of readdirSync('tests/fixtures/trend'))files.push('tests/fixtures/trend/'+f);
const inputs=files.map(f=>JSON.parse(readFileSync(f))).sort((a,b)=>a.asOf-b.asOf);
const results=[];
for(const market of new Set(inputs.map(x=>x.market))){
 const snapshots=inputs.filter(x=>x.market===market);
 const asOf=snapshots.at(-1).asOf,from=snapshots[0].from??snapshots[0].asOf-7*86400;
 const output={market,from,asOf,mode,checkpoints:snapshots.map(x=>x.asOf)};
 for(const expand of [false,true]){
   const book=new Map();
   let previousSignals=[], replayFrom;
   for(const snapshot of snapshots){
     const {costs,frames,asOf}=snapshot;
     const report=evaluateGoldenSignals({market,asOf,costs,frames,mode,previousSignals,
       options:{...options,trendGuard:true,expand,replayFrom}});
     const gold=market==='XAUUSD';
     if(gold){previousSignals=report.signals;book.clear();}
     for(const s of report.signals){
       if(s.reverseAtActivation||s.createdAt<from||s.createdAt>asOf)continue;
       const prior=book.get(s.id);
       if(!gold && s.createdAt<=replayFrom && (!prior || !['pending','active'].includes(prior.status) ||
          prior.entry!==s.entry || prior.sl!==s.sl || prior.tp!==s.tp))continue;
       book.set(s.id,s);
     }
     replayFrom=asOf;
   }
   const rows=[...book.values()];
   const daily={};
   for(let date=day(from);date<=day(asOf);date=day(Date.parse(date)/1000+86400)){
     const issued=rows.filter(s=>day(s.createdAt)===date).length;
     const resolved=rows.filter(s=>day(s.resolvedAt)===date);
     const {closed,wins,losses,flat,winRate,netR,takeProfits,stopLosses,cutLosses,cutProfits}=stats(resolved);const fills=rows.filter(s=>day(s.fillObservedAt??s.filledAt)===date).length;
     daily[date]={issued,fills,takeProfits,stopLosses,cutLosses,cutProfits,closed,wins,losses,flat,winRate,netR};
   }
   output[expand?'revised':'original']={...stats(rows),daily,
    signals:rows.map(({id,timeframe,createdAt,resolvedAt,side,entry,sl,tp,status,r,limitOffset,activationSource,reasons})=>
      ({id,timeframe,createdAt,resolvedAt,side,entry,sl,tp,status,r,limitOffset,activationSource,reasons}))};
 }
 results.push(output);
}
console.log(JSON.stringify(results,null,2));
