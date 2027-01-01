export function nextScan(now){
 const slot=(Math.floor((now-15)/300)+1)*300+15;
 return {slot,options:{delaySeconds:Math.ceil(slot-now),retentionSeconds:600,idempotencyKey:'scan-'+slot}};
}
