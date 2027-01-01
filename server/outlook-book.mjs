import initial from './outlook-december.mjs';
import {quarters} from '../lib/market-outlook.mjs';

export function outlookBook(previous=initial, fresh, at) {
 const labels=quarters(at,5).map(q=>q.label);
 const old=new Map(previous.map(t=>[t.market,t]));
 const incoming=new Map(fresh.map(t=>[t.market,t]));
 return [...new Set([...old.keys(),...incoming.keys()])].map(market=>{
  const last=old.get(market), next=incoming.get(market);
  const history=[...(last?.history??[])];
  const prior=last?.quarters.find(q=>q.label===labels[0]);
  const rollover=last && last.period!==labels[0];
  if(rollover) history.unshift({at:last.at,quarters:last.quarters});
  const base=next??last;
  const active=prior??next?.quarters[0];
  const pinned=prior ? (rollover?last.at:last.pinned??last.at) : next?.at;
  const future=base.quarters.filter(q=>labels.slice(1).includes(q.label));
  const rows=active?[active,...future]:future;
  return {...base,period:labels[0],pinned,history,quarters:rows,
   id:[market,labels[0],active?.target].join('|'),
   title:market+' · '+labels[0]+' · '+(active?.target??'Menunggu data'),
   delayed:!next};
 });
}
