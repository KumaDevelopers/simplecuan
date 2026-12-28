// Atur umur cache dan jeda polling Sentimen agar hemat Active CPU Vercel.
export const ALERT_POLL_SECONDS=300;

// Sampai kapan (detik epoch) hasil satu timeframe boleh dipakai ulang.
export function cacheUntil(row,span,now){
 if(!row)return now+60;
 // Pasar tutup: candle tidak akan berubah, jangan ambil ulang tiap menit.
 if(row.stale)return now+(now-row.end>Math.max(900,span*3)?300:60);
 return Math.max(now+15,Math.min(now+3600,row.end+span+3));
}

// Jeda berikutnya di browser. Halaman aktif: 60-300 detik mengikuti penutupan candle.
export function pollDelay(active,next){
 if(!active)return ALERT_POLL_SECONDS;
 return Math.min(300,Math.max(60,Number(next)||60));
}
