// Ringan: dipakai route yang hanya butuh candle, tanpa memuat engine Golden.
import {apiFetch} from './api.mjs';
import {byId} from '../lib/instruments.mjs';

export async function history(symbol,frame,limit,before){
 const provider=byId[symbol]?.category==='Crypto'?'binance':'auto';
 const query=new URLSearchParams({symbol,frame,provider,limit:String(limit)});
 if(before)query.set("before",String(before));
 const response=await apiFetch(new Request('https://internal.invalid/api/history?'+query),process.env);
 if(!response?.ok)throw Error('Feed unavailable');
 const feed=await response.json();
 if(feed.stale||feed.observation||!feed.bars?.length||feed.source!==(provider==='binance'?'Binance Spot':'biquote MT5'))
   throw Error('Invalid feed');
 return feed.bars;
}
