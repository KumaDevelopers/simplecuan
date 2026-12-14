export function discountPercent({price,original}) { return original>0 ? (original-price)/original*100 : 0; }
export const discountLabel = plan => new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(discountPercent(plan))+'%';
export const plans = Object.freeze([
 {id:'quarter',name:'3 Bulan',price:100000,original:300000,originalLabel:'Rp100.000 / bulan',months:3,monthly:'Rp33.333,33'},
 {id:'year',name:'1 Tahun',price:250000,original:750000,originalLabel:'Rp750.000 / tahun',months:12,monthly:'Rp20.833,33'},
 {id:'lifetime',name:'Selamanya',price:1000000,original:3000000,originalLabel:'Rp3.000.000',months:0,monthly:null},
].map(plan=>Object.freeze({...plan,saving:discountPercent(plan),saved:plan.original-plan.price})));
export const getPlan = id => plans.find(p=>p.id===id);
// Admin-granted access durations are separate from purchasable renewal plans.
// Keep existing quarter/year IDs for backwards compatibility with stored accounts.
export const accessDurations = Object.freeze([
 ...Array.from({length:12},(_,i)=>{
   const months=i+1;
   return Object.freeze({id:months===3?'quarter':months===12?'year':`month_${months}`,name:`${months} Bulan`,months});
 }),
 Object.freeze({id:'lifetime',name:'Selamanya',months:0}),
]);
export const getAccessDuration = id => accessDurations.find(p=>p.id===id);

export const rupiah = amount => 'Rp'+Number(amount).toLocaleString('id-ID');
export const reasonMessages = Object.freeze({device_limit:'Batas perangkat akun terlampaui. Seluruh perangkat telah dikeluarkan demi keamanan akun. Silakan masuk kembali.',admin_logout:'Administrator mengakhiri sesi akun ini. Silakan masuk kembali.',revoked:'Akses akun telah dicabut oleh administrator.',password_changed:'Kata sandi akun telah diubah. Silakan masuk kembali.',replaced:'Sesi ini digantikan oleh login baru pada perangkat yang sama.',ended:'Sesi berakhir. Silakan masuk kembali.',expired:'Masa aktif akun Anda telah habis. Pilih paket untuk mengaktifkan kembali akses.',manual:'Anda telah keluar dari akun.'});
export function reasonMessage(reason){return reasonMessages[reason]||reasonMessages.ended;}
export function paidTransaction(data,order){
 return data?.order_id===order.id && String(data.status_code)==='200' && data.currency==='IDR' && Number(data.gross_amount)===Number(order.amount) && (data.transaction_status==='settlement' && (!data.fraud_status||data.fraud_status==='accept') || data.transaction_status==='capture' && data.fraud_status==='accept');
}
