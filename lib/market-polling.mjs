// Poll the shared board without navigating or remounting the page.
// Only one request per mounted feed; the server's database lease limits scans.
export function startBoardPolling({
 url,onData,onError,document:doc=globalThis.document,window:win=globalThis.window,
 fetcher=globalThis.fetch,clock=globalThis,now=()=>Date.now()/1000,
 interval=30_000,timeout=65_000,
}){
 let stopped=false,controller=null,timer=null,lastAt=-Infinity,failures=0;
 function clear(){
  if(timer!==null){clock.clearTimeout(timer);timer=null}
 }
 function schedule(delay){
  clear();
  if(!stopped&&!doc.hidden)timer=clock.setTimeout(()=>{timer=null;void read()},delay);
 }
 async function read(){
  clear();
  if(stopped||doc.hidden||controller)return;
  const request=new AbortController();
  controller=request;
  let expired=false;
  const deadline=clock.setTimeout(()=>{expired=true;request.abort()},timeout);
  try{
   const res=await fetcher(url,{cache:'no-store',signal:request.signal,credentials:'same-origin'});
   if(!res.ok)throw Error('Market response unavailable');
   const data=await res.json();
   if(stopped||request.signal.aborted)return;
   if(!Array.isArray(data?.rows)||!Number.isFinite(data.at)||data.at<lastAt)throw Error('Invalid or older snapshot');
   lastAt=data.at;
   onData(data);
   const stale=now()-data.at>150;
   failures=stale?failures+1:0;
   onError(stale);
  }catch{
   if(!stopped&&(expired||!request.signal.aborted)){failures++;onError(true)}
  }finally{
   clock.clearTimeout(deadline);
   controller=null;
   if(!stopped)schedule(failures?Math.min(interval,10_000*2**Math.min(failures-1,3)):interval);
  }
 }
 const wake=()=>{if(doc.hidden){clear();return}void read()};
 doc.addEventListener('visibilitychange',wake);
 for(const event of ['focus','online','pageshow'])win.addEventListener(event,wake);
 wake();
 return {
  refresh:wake,
  stop(){
   stopped=true;clear();controller?.abort();
   doc.removeEventListener('visibilitychange',wake);
   for(const event of ['focus','online','pageshow'])win.removeEventListener(event,wake);
  }
 };
}
