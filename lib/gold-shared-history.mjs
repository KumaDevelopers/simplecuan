import {goldenWibDay} from './golden-daily.mjs';
import {isGoldenOutcome} from './golden-display.mjs';

// Read-only history. Never feed these records back into the live/replay engine.
export const GOLD_HISTORY_SECONDS=90*86400;
const terminal=new Set(['tp','sl','cut','unresolved','cancelled','expired']);
const recordAt=s=>s.resolvedAt??s.createdAt;
export function historicalGoldRecord(s){
 return !!s&&s.market==='XAUUSD'&&s.mode==='technical-replay'&&!s.reverseAtActivation&&
   typeof s.id==='string'&&typeof s.version==='string'&&terminal.has(s.status)&&
   ['buy','sell'].includes(s.side)&&[s.createdAt,s.entry,s.sl,s.tp,recordAt(s)].every(Number.isFinite)&&
   (!isGoldenOutcome(s)||(Number.isFinite(s.r)&&Number.isFinite(s.resolvedAt)&&Number.isFinite(s.exit)));
}
const inRetention=(s,asOf,cutoff)=>historicalGoldRecord(s)&&recordAt(s)<=asOf&&recordAt(s)>=cutoff;
export function retainGoldSimArchives(prior,current,asOf,cutoff=asOf-GOLD_HISTORY_SECONDS){
 const groups=new Map();
 const present=new Map((current?.signals??[]).map(s=>[s.id+'@'+s.version,s]));
 const add=(book,onlyMissing=false)=>{
   for(const s of book?.signals??[]){
     if(!inRetention(s,asOf,cutoff))continue;
     const next=present.get(s.id+'@'+s.version);
     if(onlyMissing&&next&&(!isGoldenOutcome(s)||isGoldenOutcome(next)&&s.status===next.status&&s.r===next.r&&s.exit===next.exit&&s.resolvedAt===next.resolvedAt))continue;
     let group=groups.get(s.version);
     if(!group){group={key:'server-'+s.version,kind:'server',version:s.version,asOf:book.asOf??book.evaluatedAt??asOf,records:new Map()};groups.set(s.version,group);}
     group.asOf=Math.max(group.asOf,book.asOf??book.evaluatedAt??asOf);
     const old=group.records.get(s.id);
     // A later complete observation may resolve an earlier unresolved record.
     // A completed archived outcome itself is never overwritten.
     if(!old||!isGoldenOutcome(old)&&isGoldenOutcome(s))group.records.set(s.id,s);
   }
 };
 for(const b of prior?.goldSimArchives??[])add(b);
 add(prior?.previousGoldSim);
 add(prior?.replayReport,true);
 return [...groups.values()].map(({records,...b})=>({...b,signals:[...records.values()]})).sort((a,b)=>b.asOf-a.asOf);
}
export function goldHistoryBooks(state){
 if(state.market?.id!=='XAUUSD')return [];
 const books=[...(state.goldRecoveryBooks??[]),...(state.goldSimArchives??[])];
 const legacy=state.previousGoldSim;
 if(legacy&&!books.some(b=>b.key==='server-'+legacy.version))books.push({...legacy,key:'server-'+legacy.version,kind:'server'});
 return books.filter(b=>Array.isArray(b.signals)&&b.signals.length>0);
}
export function goldHistoryBookName(book){
 return (book.kind==='audit'?'Arsip audit SIM Gold v':book.kind==='diagnostic'?'Arsip ekspor SIM Gold v':'Arsip server SIM Gold v')+book.version;
}
// Display-only fallback: the current ledger is authoritative for a duplicate
// setup. Same-version recovered outcomes fill its gaps; older versions appear
// on days not covered by a newer book. The original books remain selectable.
export function goldDisplayReplay(state){
 const current=state.replayReport?.signals??[];
 if(state.market?.id!=='XAUUSD')return current;
 const version=state.replayReport?.version;
 const result=new Map(current.map(s=>[s.id,s]));
 const dayVersions=new Map();
 const day=s=>goldenWibDay(s.filledAt??s.createdAt);
 for(const s of current){if(isGoldenOutcome(s)&&!s.reverseAtActivation)dayVersions.set(day(s),s.version??version);}
 const books=goldHistoryBooks(state).sort((a,b)=>Number(b.version===version)-Number(a.version===version)||b.asOf-a.asOf||Number(b.kind==='audit')-Number(a.kind==='audit'));
 for(const book of books){
   for(const s of book.signals){
     if(!historicalGoldRecord(s)||!isGoldenOutcome(s))continue;
     if(['4.6.46','4.6.75'].includes(version)&&s.version==='4.6.64'&&s.createdAt>=Date.parse('2026-12-22T00:00:00+07:00')/1000)continue;
     const d=day(s),selectedVersion=dayVersions.get(d);
     if(selectedVersion&&selectedVersion!==s.version)continue;
     const existing=result.get(s.id);
     if(existing&&existing.status!=='unresolved')continue;
     result.set(s.id,{...s,historyOrigin:book.kind});
     dayVersions.set(d,s.version);
   }
 }
 return [...result.values()];
}
export function goldHistoryStats(rows){
 const fills=rows.filter(s=>Number.isFinite(s.filledAt));
 const closed=rows.filter(s=>isGoldenOutcome(s)&&Number.isFinite(s.r));
 const wins=closed.filter(s=>s.r>0).length;
 return {fills:fills.length,closed:closed.length,wins,losses:closed.filter(s=>s.r<0).length,unresolved:rows.filter(s=>s.status==='unresolved').length,winRate:closed.length?100*wins/closed.length:null};
}
