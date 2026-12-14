// Memory only. Limit both completed entries and retained in-flight requests.
export function newsCache<T>(capacity:number, lifetime:(value:T)=>number){
 const ready=new Map<string,{until:number;value:T}>();
 const pending=new Map<string,Promise<T>>();
 function peek(key:string){
  const cached=ready.get(key);
  if(!cached)return;
  if(cached.until<=Date.now()){ready.delete(key);return;}
  return cached.value;
 }
 function load(key:string,fetcher:()=>Promise<T>,force=false):Promise<T>{
  const hit=peek(key);
  if(!force&&hit!==undefined)return Promise.resolve(hit);
  const running=pending.get(key);
  if(running)return running;
  const job=Promise.resolve().then(fetcher).then(value=>{
   const ttl=lifetime(value);
   if(ttl>0){
    ready.delete(key);
    if(ready.size>=capacity)ready.delete(ready.keys().next().value!);
    ready.set(key,{until:Date.now()+ttl,value});
   }
   return value;
  }).finally(()=>{if(pending.get(key)===job)pending.delete(key);});
  if(pending.size<capacity)pending.set(key,job);
  return job;
 }
 return {peek,load};
}
