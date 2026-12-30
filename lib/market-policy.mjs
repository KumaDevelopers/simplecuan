import {cryptoPair,cryptoPips} from "./crypto-units.mjs";
import {byId} from './instruments.mjs';
import {listed} from './market-december.mjs';
export function forexWeekday(t){
 const weekday=new Date((t+25200)*1000).getUTCDay();
 return weekday>=1&&weekday<=5;
}
export const day=t=>new Date((t+25200)*1000).toISOString().slice(0,10);
export const open=s=>['pending','active'].includes(s.status);
export const done=s=>['tp','sl','cut'].includes(s.status);
export const decimal=x=>Math.round(x*10)/10;
export const pip=id=>cryptoPair(id)?cryptoPips[id]:id==='XAUUSD' ? .1 : id.endsWith('JPY') ? .01 : .0001;
export function performance(rows,at){
 const recent=rows.filter(s=>done(s)&&(Number.isFinite(s.pips)||Number.isFinite(s.r))&&s.resolvedAt<=at&&s.resolvedAt>at-604800)
 .sort((a,b)=>b.resolvedAt-a.resolvedAt);
 const sample=recent.slice(0,20);
 const days=[day(at),day(at-86400)].map(date=>{
  const cohort=recent.filter(s=>day(s.resolvedAt)===date);
  const n=cohort.length,wins=cohort.filter(s=>(Number.isFinite(s.pips)?s.pips:s.r)>0).length;
  return {date,n,wins,wr:n?100*wins/n:null};
 });
 const wins=sample.filter(s=>(Number.isFinite(s.pips)?s.pips:s.r)>0).length,n=sample.length;
 return {n,wins,days,wr:n?100*wins/n:null};
}
export function totals(rows){
 const closed=rows.filter(s=>done(s)&&Number.isFinite(s.pips));
 const count=fn=>closed.filter(fn).length,sum=fn=>decimal(closed.reduce((v,s)=>v+(fn(s)?s.pips:0),0));
 return {wr:closed.length?decimal(100*count(s=>s.pips>0)/closed.length):null,n:closed.length,
 profit:sum(s=>s.pips>0),loss:sum(s=>s.pips<0),net:sum(()=>true),slPips:sum(s=>s.status==='sl'),
 tp:count(s=>s.status==='tp'),sl:count(s=>s.status==='sl'),cp:count(s=>s.status==='cut'&&s.pips>0),cl:count(s=>s.status==='cut'&&s.pips<0)};
}
export const activationTime=s=>s.fillObservedAt??s.filledAt;
const publicMode=s=>(s?.mode==='live'||s?.mode==='technical-replay')&&listed(s);
export const publicActive=s=>s?.status==='active'&&publicMode(s)&&!s.directionHeld&&Number.isFinite(activationTime(s));
export const publicResult=s=>publicMode(s)&&done(s)&&Number.isFinite(s.sharedAt)&&
 Number.isFinite(activationTime(s))&&Number.isFinite(s.resolvedAt)&&Number.isFinite(s.pips);
export function resultName(s){
 if(s.status==='tp')return 'TP';
 if(s.status==='sl')return 'SL';
 const value=Number.isFinite(s.pips)?s.pips:s.r;
 return value>0?'Cut profit':value<0?'Cut loss':'BE';
}
export function activeFeed(feed){
 if(!feed)return feed;
 const rows=feed.rows??[];
 const today=feed.day??day(feed.at??Math.floor(Date.now()/1000));
 return {...feed,rows:[...rows.filter(publicActive),...rows.filter(s=>publicResult(s)&&day(s.resolvedAt)===today).sort((a,b)=>b.resolvedAt-a.resolvedAt)]};
}
export function distribute(previous,rows,now,blocked=[],prior=null){
 const today=day(now),currentById=new Map(rows.map(s=>[s.id,s]));
 // Internal daily ledger retains published outcomes for the net cap.
 // A legacy pending card never reserves a public slot or contributes a result.
 const selected=previous.filter(s=>publicActive(s)||publicResult(s)).map(s=>{
  if(publicResult(s))return s; // Keep the first settled result even after a replay rebuild.
  const current=currentById.get(s.id);
  if(!current||current.mode!==s.mode)return null;
  return {...current,sharedAt:s.sharedAt??activationTime(s)};
 }).filter(s=>s&&(publicActive(s)||(done(s)&&Number.isFinite(s.resolvedAt)&&s.resolvedAt<=now&&now-s.resolvedAt<86400)));
 const net=totals(selected.filter(s=>done(s)&&day(s.resolvedAt)===today)).net;
 // Keep the release count even when a provider temporarily drops a signal.
 const same=prior?.day===today;
 const carry=same?prior.carry:prior?.day<today?prior.debt:0;
 const target=decimal(40+carry);
 const issued=new Set(same?prior.ids:[]);
 for(const s of previous)if(Number.isFinite(s.sharedAt)&&day(s.sharedAt)===today&&(publicActive(s)||publicResult(s)))issued.add(s.id);
 const eligible=rows.filter(s=>{
  if(issued.has(s.id)||!publicActive(s)||blocked.includes(s.market)||!Number.isFinite(s.score))return false;
  const activated=activationTime(s);
  return ((s.engine!=='Premium'&&byId[s.market]?.category!=='Forex')||forexWeekday(now))&&
    s.createdAt<=activated&&activated<=now&&day(activated)===today&&!selected.some(p=>p.id===s.id);
 });
 eligible.sort((a,b)=>b.score-a.score||Number(b.engine==='Golden')-Number(a.engine==='Golden')||activationTime(b)-activationTime(a));
 if(net<target&&issued.size<2&&!selected.some(publicActive)&&eligible.length){
  issued.add(eligible[0].id);
  selected.unshift({...eligible[0],sharedAt:now});
 }
 const remaining=decimal(Math.max(0,target-net));
 // A day without releases or settlements does not add another daily target.
 const debt=issued.size||selected.some(s=>publicResult(s)&&day(s.resolvedAt)===today)?remaining:carry;
 return {rows:selected,day:today,net,target,carry,remaining,released:issued.size,limit:2,
  quota:{day:today,ids:[...issued],carry,debt}};
}
