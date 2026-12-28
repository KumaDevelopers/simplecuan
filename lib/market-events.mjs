import {done,activationTime,resultName} from './market-policy.mjs';
import {inSeason} from './market-december.mjs';
export function notices(rows,blocked,now,includeSim=false){
 const out={golden:[],hasil:[]};
 for(const s of rows){
  const active=s.status==='active',at=active?activationTime(s):s.resolvedAt;
  const sim=includeSim&&active&&s.mode==='technical-replay';
  if(!inSeason(s)||!s.id||s.directionHeld||(!sim&&s.mode!=='live')||!Number.isFinite(at)||at>now||now-at>300)continue;
  const pair=s.market+' · '+s.side.toUpperCase()+' '+s.timeframe.toUpperCase();
  if(active&&!blocked.includes(s.market))out.golden.push({id:(sim?'sim:':'active:')+s.id,title:(sim?'SIM · ':'LIVE · ')+pair+' · Entry '+s.entry,at});
  else if(done(s)&&Number.isFinite(s.pips))out.hasil.push({id:'closed:'+s.id,title:pair+' · '+resultName(s)+' '+(s.pips>0?'+':'')+s.pips+' pip',at});
 }
 for(const list of Object.values(out))list.sort((a,b)=>b.at-a.at);
 return out;
}
