// Neon always supplies the committed revision. Cache only immutable serialized
// market data. No sessions, user responses, access decisions or lease state.
import {gzipSync,gunzipSync} from 'node:zlib';
const hot=new Map();
const ttl=1200;
export const encodeSnapshot=value=>gzipSync(JSON.stringify(value),{level:5}).toString('base64');
export const decodeSnapshot=value=>JSON.parse(gunzipSync(Buffer.from(value,'base64')).toString());
function remember(slot,key,value){
 if(value.length<=6000000)hot.set(slot,{key,value,expires:Date.now()+ttl*1000});
}
const width=640000;
async function remote(key,value){
 if(!process.env.VERCEL)return null;
 const {unstable_cache}=await import('next/cache');
 // A read miss must not populate an empty cache entry. Separate chunks stay
 // below the response size limit, including JSON and transport overhead.
 const part=i=>unstable_cache(async()=>{
  if(!value)throw Error('Snapshot miss');
  return {size:value.length,chunk:value.slice(i*width,(i+1)*width)};
 },['sc-market-v1',process.env.VERCEL_ENV||'local',key,String(i)],{revalidate:ttl})();
 const first=await part(0);
 if(!first?.size||first.size>6000000)return null;
 const rest=await Promise.all(Array.from({length:Math.ceil(first.size/width)-1},(_,i)=>part(i+1)));
 const packed=first.chunk+rest.map(x=>x.chunk).join('');
 return packed.length===first.size?packed:null;
}
async function limited(task){
 let timer;
 try{return await Promise.race([task,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1200)})])}
 catch{return null}finally{clearTimeout(timer)}
}
export async function rememberSnapshot(slot,version,value){
 if(!version||!value||value.length>6000000)return;
 const key=slot+':'+version;
 remember(slot,key,value);
 await limited(remote(key,value));
}
export async function cachedSnapshot(slot,version){
 if(!version)return null;
 const key=slot+':'+version,entry=hot.get(slot);
 const packed=entry?.key===key&&entry.expires>Date.now()?entry.value:await limited(remote(key));
 if(!packed)return null;
 try{
  const data=decodeSnapshot(packed);
  remember(slot,key,packed);
  return data;
 }catch{return null}
}
