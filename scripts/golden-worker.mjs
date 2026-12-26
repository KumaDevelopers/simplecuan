import {verifiedGoldenMarkets} from '../lib/golden-market-access.mjs';
import {publishFx,fxRoom} from '../server/telegram-fx.mjs';
import {telegram} from '../server/orlena.mjs';
import {board} from "../server/market-board.mjs";
// Optional long-lived Node process outside Vercel. No HTTP server or inbound port.
import {neon} from '@neondatabase/serverless';
import {sharedScan} from '../server/golden-store.mjs';
import {scanMarket} from '../server/golden-shared.mjs';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL belum diatur');
const sql=neon(process.env.DATABASE_URL);
let stopping=false;
for(const event of ['SIGINT','SIGTERM'])process.on(event,()=>{stopping=true});
async function serve(symbol){
   try{
     const result=await sharedScan(sql,symbol,scanMarket,-1,true);
     console.log(new Date().toISOString(),symbol,result.revision,result.failed?'failed':'ok');
   }catch(error){console.warn(symbol,error.name)}
}
do{await Promise.all(verifiedGoldenMarkets.map(serve));try{const feed=await board(sql,"public_feed",true);if(fxRoom())await publishFx(sql,feed,telegram)}catch(e){console.warn("Signal Market / Telegram FX",e.name)}
 if(stopping||process.argv.includes("--once"))break;await new Promise(resolve=>setTimeout(resolve,60000));}while(!stopping);
