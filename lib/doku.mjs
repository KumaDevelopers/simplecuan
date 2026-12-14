import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
export function signature({clientId,requestId,timestamp,target,body,secret}){
 const parts=[`Client-Id:${clientId}`,`Request-Id:${requestId}`,`Request-Timestamp:${timestamp}`,`Request-Target:${target}`];
 if(body!==undefined)parts.push(`Digest:${createHash('sha256').update(body).digest('base64')}`);
 return 'HMACSHA256='+createHmac('sha256',secret).update(parts.join('\n')).digest('base64');
}
export function verifiedNotification(headers,body,target,config){
 const clientId=headers.get('client-id'),requestId=headers.get('request-id'),timestamp=headers.get('request-timestamp'),given=headers.get('signature');
 if(clientId!==config.clientId||!requestId||requestId.length>128||!timestamp||!Number.isFinite(Date.parse(timestamp))||!given)return false;
 const expected=signature({clientId,requestId,timestamp,target,body,secret:config.secret});
 const a=Buffer.from(given),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);
}
export const validInvoice=id=>typeof id==='string'&&/^SC[a-f0-9]{26}$/.test(id);
export const validRecovery=token=>typeof token==='string'&&/^[a-f0-9]{64}$/.test(token);
export function paymentStatus(data,order){
 if(data?.order?.invoice_number!==order.id)return null;
 const amount=data.order.amount;
 if(!['number','string'].includes(typeof amount)||!/^\d+(?:\.0+)?$/.test(String(amount))||Number(amount)!==Number(order.amount))return null;
 if(data.order.currency!=null&&data.order.currency!=='IDR')return null;
 // Checkout child channels may use their own request ID; invoice is the immutable unique merchant reference.
 const status=data.transaction?.status;
 if(status==='SUCCESS'&&(/AUTHORIZE/i.test(String(data.service?.id||''))||String(data.payment?.type||'').toUpperCase()==='AUTHORIZE'))return null;
 return ['SUCCESS','EXPIRED','REFUNDED','PENDING','FAILED','TIMEOUT','REDIRECT'].includes(status)?status:null;
}
export function customerDetails(data){
 const name=typeof data?.name==='string'?data.name.trim().replace(/\s+/g,' '):'';
 const email=typeof data?.email==='string'?data.email.trim().toLowerCase():'';
 const rawPhone=typeof data?.phone==='string'?data.phone.trim().replace(/[\s().-]/g,''):'';
 const phone=rawPhone.startsWith('0')?'62'+rawPhone.slice(1):rawPhone.replace(/^\+/,'');
 if(name.length<2||name.length>80||/[\x00-\x1f\x7f]/.test(name)||email.length>120||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{8,16}$/.test(phone))return null;
 return {name,email,phone};
}
export function checkoutUrl(value){
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['jokul.doku.com','sandbox.doku.com','checkout.doku.com','checkout-sandbox.doku.com'].includes(url.hostname)?url.href:null;}catch{return null;}
}
