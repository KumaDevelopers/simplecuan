export function signature(args:{clientId:string;requestId:string;timestamp:string;target:string;body?:string;secret:string}):string;
export function verifiedNotification(headers:Headers,body:string,target:string,config:{clientId:string;secret:string}):boolean;
export function validInvoice(id:unknown):id is string;
export function validRecovery(token:unknown):token is string;
export function paymentStatus(data:any,order:{id:string;amount:number}):string|null;
export function customerDetails(data:unknown):{name:string;email:string;phone:string}|null;
export function checkoutUrl(value:unknown):string|null;
