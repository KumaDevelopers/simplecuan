import {removedMarkets} from './market-december.mjs';
import {verifiedGoldenMarkets} from './golden-market-access.mjs';
import {markets,frames,validBar} from './instruments.mjs';

export const symbols=[...verifiedGoldenMarkets,...markets.filter(m=>m.category==='Forex'&&!removedMarkets.includes(m.id)).map(m=>m.id)];
export const periods=['1m','5m','15m','30m','1h','4h','1d','1w'];
export const tags=['M1','M5','M15','M30','H1','H4','D1','W1'];
export const labels=['Strong Sell','Sell','Neutral','Buy','Strong Buy'];
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
function ema(a,n){
 let e=avg(a.slice(0,n));
 for(let i=n;i<a.length;i++)e+=(a[i]-e)*2/(n+1);
 return e;
}
export function sentiment(bars,tf,now){
 const span=frames[tf];
 if(!periods.includes(tf))return null;
 const xs=[...new Map(bars.filter(b=>b.closed===true&&validBar(b)&&b.end<=now&&b.end>b.time&&b.close>0).map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time).slice(-100);
 if(xs.length<55)return null;
 const last=xs.at(-1),c=xs.map(b=>b.close),price=last.close;
 const diff=c.slice(1).map((v,i)=>v-c[i]);
 const atr=avg(xs.slice(-14).map((b,i)=>Math.max(b.high,c.at(i-15))-Math.min(b.low,c.at(i-15))));
 const eps=Math.max(atr*.08,price*1e-8);
 const votes=[];
 function vote(n,t=eps){votes.push(n>t?1:n< -t?-1:0)}
 for(const n of [5,10,20,30,50]){vote(price-avg(c.slice(-n)));vote(price-ema(c,n))}
 for(const [fast,slow] of [[5,10],[10,20],[20,50]])vote(ema(c,fast)-ema(c,slow));
 for(const n of [3,7,14])vote(price-c.at(-n-1),.3*atr+eps);
 for(const n of [9,14,26]){
  const a=xs.slice(-n),h=Math.max(...a.map(b=>b.high)),l=Math.min(...a.map(b=>b.low));
  vote(price-(h+l)/2,(h-l)*.1+eps*.01);
 }
 for(const n of [7,14]){
  const a=diff.slice(-n);
  vote(avg(a),avg(a.map(Math.abs))*.1+eps*.001);
 }
 const macd=c.slice(25).map((_,i)=>ema(c.slice(0,i+26),12)-ema(c.slice(0,i+26),26));
 vote(macd.at(-1));vote(macd.at(-1)-ema(macd,9),eps*.4);
 vote(avg(xs.slice(-5).map(b=>b.close-b.open)));
 const dm=xs.slice(-14).map((b,i)=>{
  const prior=xs.at(i-15),up=b.high-prior.high,down=prior.low-b.low;
  return up>down?Math.max(0,up):down>up?-Math.max(0,down):0;
 });
 vote(avg(dm));
 const buy=votes.filter(v=>v===1).length,sell=votes.filter(v=>v===-1).length;
 const score=(buy-sell)/votes.length;
 const rating=score>=.6?4:score>=.2?3:score<=-.6?0:score<=-.2?1:2;
 return {tf,end:last.end,price,buy,sell,neutral:votes.length-buy-sell,score,rating,stale:now-last.end>=span+60};
}
export function changes(previous,rows,symbol){
 const state={...previous},items=[];
 for(const row of rows){
  if(!row||row.stale)continue;
  const key=symbol+'/'+row.tf,prior=state[key];
  if(prior&&prior.end>=row.end)continue;
  if(prior&&prior.rating!==row.rating)items.push({id:key+'/'+row.end,title:symbol+' · '+tags[periods.indexOf(row.tf)]+' · '+labels[prior.rating]+' → '+labels[row.rating]});
  state[key]={end:row.end,rating:row.rating};
 }
 return {state,items};
}
