import {publishFx} from './telegram-fx.mjs';
// Defer the notification once per successful database scan. Never send member data.
export function afterMarketCommit(sql,after,api,publish=publishFx){
 return publicFeed=>after(async()=>{
  try{
   const result=await publish(sql,publicFeed,api);
   if(!result.enabled||result.failed)console.warn('SimpleCuan FX',result.reason??'delivery_failed');
  }catch(error){console.warn('SimpleCuan FX',error.name)}
 });
}
