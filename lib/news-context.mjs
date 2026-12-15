// Extract explicit weight / rupiah pairs from price-list rows. Never invent a
// price, calculate a change, or associate a weight with multiple currency values.
export function articlePriceFacts(paragraphs){
 const facts=new Set();
 for(const raw of paragraphs||[]){
  const text=String(raw).replace(/\s+/g,' ').trim();
  if(text.length>220||/^(?:baca juga|simak juga|related)/i.test(text))continue;
  const weights=[...text.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(?:gram|gr)\b/gi)];
  const prices=[...text.matchAll(/\bRp\s*(\d[\d.,]*)/gi)];
  if(weights.length!==1||prices.length!==1||prices[0].index<weights[0].index)continue;
  const between=text.slice(weights[0].index+weights[0][0].length,prices[0].index);
  if(between.length>75||/[.!?]/.test(between)||/\b(?:dari|sebelumnya|naik|turun|selisih|kenaikan|penurunan|diskon|buyback)\b/i.test(text))continue;
  if(/\bper\s*$/i.test(text.slice(0,weights[0].index)))continue;
  if(/\bper\s*(?:gram|gr)\b/i.test(text.slice(prices[0].index+prices[0][0].length)))continue;
  const brand=text.match(/\b(?:Antam|UBS|Galeri 24)\b/i)?.[0];
  facts.add(`${brand?brand+' · ':''}${weights[0][1]} gram: Rp${prices[0][1].replace(/[.,]+$/,'')}`);
  if(facts.size>=8)break;
 }
 return [...facts];
}

// Short, attributed evidence snippets, not a copy of the article or invented facts.
// At most 24 words total; at most one excerpt per paragraph, prioritizing amounts.
export function articleHighlights(paragraphs,preview='') {
 const seen=new Set(),out=[];
 const base=String(preview).toLowerCase().replace(/\s+/g,'');
 for (const raw of paragraphs||[]) {
  const text=String(raw).replace(/\s+/g,' ').trim();
  if(!text||/^(?:baca juga|read also|advertisement|iklan|related|simak juga|sumber:)/i.test(text))continue;
  const words=text.split(' '),candidates=[];
  for(let i=0;i<words.length;i++){
   const vicinity=words.slice(Math.max(0,i-2),i+3).join(' ');
   const w=words[i].replace(/[;:!?)]$/,'');
   const monetary=/(?:^(?:rp|us\$|\$|usd|idr|eur)\d|^(?:rp|us\$|\$|usd|idr|eur)$)/i.test(w);
   const numeric=/^\d[\d.,]*(?:%|bps)?$/i.test(w);
   if(!monetary&&!numeric)continue;
   if(!monetary&&!/(?:\b(?:rp|usd|idr|eur|gram|persen|percent|bps|poin|basis|million|billion|juta|miliar|triliun|ounce|ons)\b|us\$|\$|\d%)/i.test(vicinity))continue;
   const amount=(monetary&&/^(?:rp|us\$|\$|usd|idr|eur)$/i.test(w)?w+(words[i+1]||''):w).toLowerCase().replace(/[.,;:)]+$/,'');
   if(amount.length<2||base.includes(amount.replace(/\s+/g,''))||seen.has(amount))continue;
   const start=Math.max(0,i-4),end=Math.min(words.length,start+8);
   const snippet=words.slice(start,end).join(' ').replace(/[,;:]+$/,'');
   if(snippet.length<15||base.includes(snippet.toLowerCase().replace(/\s+/g,'')))continue;
   candidates.push({snippet,amount,score:monetary?3:w.includes('%')?2:1});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const best=candidates.find(c=>!out.some(x=>{const a=x.toLowerCase().split(' '),b=c.snippet.toLowerCase().split(' ');return a.filter(w=>b.includes(w)).length>=Math.min(a.length,b.length)-2;}));
  if(best){out.push(best.snippet);seen.add(best.amount);}
  if(out.length===3)break;
 }
 return out;
}
