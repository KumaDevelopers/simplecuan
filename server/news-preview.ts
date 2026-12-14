import {load} from 'cheerio';
import {extendedPreviewText} from '../lib/market-news.mjs';

// Limit response bodies before parsing. No article body is returned to the browser.
export async function readNewsBody(response:Response,limit:number):Promise<string|null>{
 if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel().catch(()=>{});return null;}
 if(!response.body)return null;
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,body='';
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null;}body+=decoder.decode(value,{stream:true});}
  return body+decoder.decode();
 }finally{reader.releaseLock();}
}
export function publisherPreview(value:string,title:string):string|null{
 if(!value||value.length>500_000)return null;
 const $=load(value);$('script,style,noscript,iframe,img,svg,form,ul,ol').remove();
 // Preserve whitespace at paragraph boundaries; use text only, never render publisher HTML.
 $('p,div,br,li').each((_,el)=>{$(el).append(' ');});
 return extendedPreviewText($.root().text(),title);
}
