import {goldenWibDay,goldenDailyReport} from './golden-daily.mjs';
import {summarizeGoldenSignals,GOLDEN_FRAMES,GOLDEN_VERSION} from './golden-engine.mjs';

export function goldScope(source,costs){
  const fees=['spread','commission','slippage'].map(k=>costs?.[k]);
  return fees.every(n=>Number.isFinite(n)&&n>=0)? JSON.stringify(['XAUUSD',source,...fees]):'';
}
const final=s=>s?.market==='XAUUSD'&&s.mode==='technical-replay'&&typeof s.id==='string'&&
  ['tp','sl','cut','expired','cancelled'].includes(s.status)&&Number.isFinite(s.resolvedAt)&&s.createdAt<=s.resolvedAt;

// Record terminal SIM results only. Old versions never become inputs to execution.
export function collectDays(signals,asOf){
  const days=new Map();
  for(const s of signals){
    if(!final(s)||s.resolvedAt>asOf)continue;
    const day=goldenWibDay(s.resolvedAt);
    if(!days.has(day))days.set(day,{day,asOf,signals:[]});
    days.get(day).signals.push(s);
  }
  return [...days.values()];
}
export function appendDay(saved,incoming){
  if(!saved)return incoming;
  if(saved.day!==incoming.day||incoming.asOf<=saved.asOf||saved.day!==goldenWibDay(saved.asOf))return saved;
  const ids=new Set(saved.signals.map(s=>s.id));
  const additions=incoming.signals.filter(s=>s.resolvedAt>saved.asOf&&!ids.has(s.id));
  return additions.length?{...saved,asOf:incoming.asOf,signals:[...saved.signals,...additions]}:saved;
}
export function displayGoldHistory(report,days){
  if(!report && days.length)report={version:GOLDEN_VERSION,market:'XAUUSD',mode:'technical-replay',
    evaluatedAt:Math.floor(Date.now()/1000),signals:[],candidates:[],rejections:[],coverage:{},diagnostics:{},limits:{},warnings:[]};
  if(!report||report.market!=='XAUUSD'||report.mode==='live'||!days.length)return report;
  // A stale feed must not roll the archive cutoff back to the last scan.
  const at=Math.max(report.evaluatedAt,...days.map(d=>d.asOf));
  const books=new Map(days.map(a=>[a.day,a]));
  const ids=new Map();
  for(const book of books.values())for(const s of book.signals)if(final(s))ids.set(s.id,s);
  for(const s of report.signals){
    if(ids.has(s.id))continue;
    const book=books.get(goldenWibDay(s.resolvedAt));
    if(book&&final(s)&&(s.resolvedAt<=book.asOf||book.day!==goldenWibDay(at)))continue;
    ids.set(s.id,s);
  }
  const signals=[...ids.values()].sort((a,b)=>a.createdAt-b.createdAt);
  const mode='technical-replay';
  return {...report,evaluatedAt:at,signals,metrics:summarizeGoldenSignals(signals,mode),
    daily:goldenDailyReport(signals,at,summarizeGoldenSignals,mode,GOLDEN_FRAMES,report.coverage)};
}

// A single read/write transaction serializes concurrent chart tabs.
// No release number in the key, and no deletion when the chart window rolls.
export async function storeGoldDays(scope,days){
  if(!scope)throw Error('Missing Gold archive identity');
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('SimpleCuan-Gold-SIM',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('sessions');
    r.onerror=()=>reject(r.error);
    r.onsuccess=()=>resolve(r.result);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('sessions','readwrite'),store=tx.objectStore('sessions');
      const request=store.getAll(IDBKeyRange.bound([scope,''],[scope,'\uffff']));
      let result;
      request.onsuccess=()=>{
        const books=new Map(request.result.map(a=>[a.day,a]));
        for(const day of days){
          const old=books.get(day.day),next=appendDay(old,day);
          if(old!==next){store.put(next,[scope,day.day]);books.set(day.day,next);}
        }
        result=[...books.values()];
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
