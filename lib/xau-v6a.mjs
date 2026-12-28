import {PAUSE} from './golden-gold-pause.mjs';
export function zones(bars,v,i){
 if(i<55)return [];
 const w=bars.slice(i-19,i+1),b=w.at(-1),p=w.at(-2),a=v[i-1].atr,f=v[i];
 if(!(a>0)||w.some((x,j)=>!x.closed||x.end-x.time!==300||j&&w[j-1].end!==x.time))return [];
 const d=Math.sign(b.close-b.open),c=d*b.close,lo=x=>d>0?x.low:-x.high,hi=x=>d>0?x.high:-x.low;
 const body=d*(b.close-b.open),range=b.high-b.low;
 if(!d||body<.15*a||range>2*a||c-lo(b)<.6*range||f.trend===-d)return [];
 const r=[];
 function add(route,level,pivot){
  if(!Number.isFinite(level)||c-level<.15*a||c-level>Math.min(3,1.15*a)||level<=pivot||level-pivot>2*a)return;
  r.push({method:PAUSE,direction:d,anchor:b.time,patternQuality:12,entry:d*(level+3),structure:d*pivot,
   priceAction:{channel:true,route,level:d*level,pivot:d*pivot,body:body/a,confirmationClosedAt:b.end},
   reasons:['XAU M5 '+route+' dengan konfirmasi candle tertutup.']});
 }
 const base=w.slice(-6,-1),top=Math.max(...base.map(hi)),bottom=Math.min(...base.map(lo));
 if(top-bottom<=2.2*a&&c>top+.08*a&&body>=.45*a)add('compression',top,bottom);
 const gap=lo(b)-hi(w.at(-3));
 if(gap>.08*a&&d*(p.close-p.open)>.5*a&&c>d*p.close)add('gap-mid',(lo(b)+hi(w.at(-3)))/2,lo(p));
 const vol=w.reduce((s,x)=>s+x.volume,0),vw=d*w.reduce((s,x)=>s+x.volume*(x.close+x.low+x.high)/3,0)/vol;
 if(vol>0&&f.trend===d&&lo(b)<=vw&&c>vw&&Math.abs(vw-d*f.fast)<.7*a)
  add('vwap',vw,Math.min(...w.slice(-4).map(lo)));
 const prev=w.slice(-12,-1),floor=Math.min(...prev.map(lo)),ceiling=Math.max(...prev.map(hi));
 if(lo(b)<floor&&c>floor+.25*a&&c<ceiling&&lo(b)>floor-.75*a)
  add('sweep-return',floor,lo(b));
 const mid=(hi(p)+lo(p))/2;
 if(f.trend===d&&d*(f.fast-v[i-4].fast)>0&&lo(b)>lo(p)&&c>hi(p)&&hi(p)-lo(p)<a)
  add('inside-retest',hi(p),Math.min(...w.slice(-3).map(lo)));
 const mean=d*f.fast;
 if(f.trend===d&&lo(p)<mean&&c>mean&&d*p.close<=mean&&c>mid)
  add('ema-reclaim',mean,Math.min(...w.slice(-4).map(lo)));
 return r;
}
export function reverse(s,b){
 if(!s.xauV6A||s.market!=='XAUUSD'||s.status!=='active'||!b.closed||b.time<s.fillObservedAt||![60,300].includes(b.end-b.time))return s;
 const d=s.side==='buy'?1:-1,prev=s.v6aMomentum;
 const bars=prev?.end===b.time&&prev.span===b.end-b.time?prev.bars:[];
 const c=d*b.close,net=c-d*s.entry;
 const peak=Math.max(net,bars.length?prev.peak:0);
 const now={c,low:d>0?b.low:-b.high,adverse:d*(b.close-b.open)<0};
 s.v6aMomentum={end:b.end,span:b.end-b.time,bars:[...bars,now].slice(-4),peak};
 const near=peak>=.8*Math.abs(s.tp-s.entry);
 const strong=now.adverse&&bars.length>=2&&c<bars.at(-1).low&&d*(b.open-b.close)>.5*(b.high-b.low)&&peak-net>=.2*peak;
 const rollover=bars.length>=2&&now.adverse&&bars.at(-1).adverse&&c<bars.at(-1).c&&bars.at(-1).c<bars.at(-2).c&&peak-net>=.15*peak;
 if(!(near&&(strong||rollover))&&(bars.length<3||peak<2||peak-net<Math.max(.6,.25*peak)||!now.adverse||!bars.at(-1).adverse||
 c>=Math.min(...bars.map(x=>x.low))||c>=bars.at(-1).c||d*b.goldDirectionPressure>0))return s;
 const cost=s.costs.spread+s.costs.commission+s.costs.slippage;
 if(net<cost+1)return s;
 const exit=+(b.close-d*s.costs.slippage).toFixed(8);
 return {...s,status:'cut',exit,resolvedAt:b.end,r:(net-cost)/s.riskWithCosts,confirmedExit:true,resolution:'XAUUSD V6-A · Pembalikan momentum terkonfirmasi'};
}

export function weakRetest(s,b){
 if(s.market!=='XAUUSD'||s.method!==PAUSE||s.timeframe!=='5m')return false;
 const d=s.side==='buy'?1:-1,range=b.high-b.low;
 return range>0&&(d>0?b.high-b.close:b.close-b.low)>.55*range&&d*(b.close-b.open)<.15*range;
}
