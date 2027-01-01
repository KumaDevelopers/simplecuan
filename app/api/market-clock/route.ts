import {handleCallback} from '@vercel/queue';
export const maxDuration=90;
const consume=handleCallback(async (message: {slot:number})=>{
 if(process.env.VERCEL_ENV!=='production'||!Number.isFinite(message.slot))return;
 // Dispatch through the production alias so a deployment never runs outdated trading code.
 const response=await fetch('https://simplecuanid.com/api/signals?scheduled=1&tick='+message.slot,
  {cache:'no-store',signal:AbortSignal.timeout(65000)});
 const feed=await response.json();
 if(!response.ok||!response.headers.has('x-next-scan')||!Number.isFinite(feed.at)||Date.now()/1000-feed.at>125)
   throw Error('Market clock requires retry');
 console.info('Market clock complete',message.slot,feed.at);
},{retry:(_,meta)=>meta.deliveryCount>=3?{acknowledge:true}:{afterSeconds:55}});

export async function POST(request:Request){return consume(request)}
