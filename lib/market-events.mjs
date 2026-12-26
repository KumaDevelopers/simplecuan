import {done,activationTime,resultName} from './market-policy.mjs';
import {inSeason} from './market-december.mjs';
export function notices(rows,blocked,now){
 const out={golden:[],hasil:[]};
 for(const s of rows){
  const active=s.status==='active',at=active?activationTime(s):s.resolvedAt;
  if(!inSeason(s)||!s.id||s.directionHeld||s.mode!=='live'||!Number.isFinite(at)||at>now||now-at>300)continue;
  const pair=s.market+' · '+s.side.toUpperCase()+' '+s.timeframe.toUpperCase();
  if(active&&!blocked.includes(s.market))out.golden.push({id:'active:'+s.id,title:pair+' · Entry '+s.entry,at});
  else if(done(s)&&Number.isFinite(s.pips))out.hasil.push({id:'closed:'+s.id,title:pair+' · '+resultName(s)+' '+(s.pips>0?'+':'')+s.pips+' pip',at});
 }
 for(const list of Object.values(out))list.sort((a,b)=>b.at-a.at);
 return out;
}
