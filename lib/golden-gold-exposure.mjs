// One concurrent M30/H1 idea per intended side. A reverse trigger's
// advertised level can differ substantially from its market fill price.
const higher=s=>s.market==='XAUUSD'&&['30m','1h'].includes(s.timeframe);
const intended=s=>s.reverseAtActivation?(s.side==='buy'?'sell':'buy'):s.side;
export function goldExposureIssue(next,existing){
  if(!higher(next))return null;
  const side=intended(next);
  for(const prior of existing){
    if(!higher(prior)||prior.mode!==next.mode||prior.createdAt>next.createdAt||prior.id===next.id||intended(prior)!==side)continue;
    if(['active','pending'].includes(prior.status))
      return 'Gold M30/H1: sudah ada posisi atau pemicu '+side.toUpperCase()+' yang belum selesai.';
    if(prior.r<0 && ['sl','cut'].includes(prior.status) && Number.isFinite(prior.resolvedAt) &&
       prior.resolvedAt<=next.createdAt && next.createdAt-prior.resolvedAt<3600)
      return 'Gold M30/H1: tunggu satu jam setelah rugi searah.';
  }
  return null;
}
export function goldReverseConfirmed(view,side){
  const d=side==='buy'?1:-1;
  return !view.blocked && view.hourDirection!==-d && view.quarter!==-d &&
    view.fast!==-d && (view.quarter===d || view.fast===d);
}
