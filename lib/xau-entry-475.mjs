// Entries only. Never consult fills, outcomes or the price path after publication.
export const xauEntryVersion='4.6.75';
export const xauStart=Date.parse('2027-01-01T12:00:00+07:00')/1000;
export function xauEntryIssue(s){
 if(s.market!=='XAUUSD')return null;
 const minimum=s.timeframe==='5m'?0:92;
 if(!Number.isFinite(s.score)||s.score<minimum)return 'Gold: skor konfirmasi di bawah '+minimum+'.';
 const higher=(s.htf??[]).filter(h=>h.status==='confirmed'&&Number.isFinite(h.closedAt)&&h.closedAt<=s.createdAt&&Number.isFinite(h.efficiency));
 if(!higher.length)return 'Gold: tunggu konfirmasi candle timeframe lebih tinggi.';
 const side=s.side==='buy'?1:-1;
 if(['1h','4h','1d','1w'].includes(s.timeframe)&&!higher.some(h=>h.structureSide===side))return 'Gold swing: tunggu struktur searah pada timeframe lebih tinggi.';
 if(higher.length>=2&&higher.every(h=>h.trend===-side))
   return 'Gold: tren kedua timeframe lebih tinggi melawan arah entry.';
 const body=s.priceAction?.body;
 if(higher.every(h=>h.efficiency<.15)&&(!Number.isFinite(body)||body<.30))
   return 'Gold: pergerakan belum terarah, tunggu body konfirmasi searah minimal 0,3 ATR.';
 return null;
}
