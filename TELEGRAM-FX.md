# SimpleCuan — Telegram FX dan Broadcast
Patch untuk basis SimpleCuan NewsFilter (20 Desember 2026) / News Responsive.
Tidak mengganti UI, strategi trading, data sinyal, atau kode referral lama.

## Instalasi
1. Simpan ZIP dan CMD di D:\Downloads. Jalankan CMD. Skrip menolak repo kotor, remote salah, dan file dasar yang berbeda (tidak memaksa overwrite).
2. Di Neon SQL Editor database produksi, jalankan db/telegram-fx.sql. Migrasi idempotent, tidak menghapus data.
3. Di Telegram, tambahkan @simplecuanbot sebagai admin SimpleCuan FX. Jika FX berupa channel, izinkan Post Messages. Untuk grup gunakan supergroup. Pertahankan izin bot di SimpleCuan Chat.
4. Untuk grup FX, admin kedua grup harus membuka /start di DM bot, lalu ketik /fxid@simplecuanbot di SimpleCuan FX. Bot mengirim ID grup via DM (setelah deploy). Untuk channel publik, gunakan Telegram getChat dengan @username channel. Jangan matikan webhook untuk mencari ID.
5. Di Vercel > Settings > Environment Variables (Production), tambahkan:
   - ORLENA_FX_CHAT_ID = ID numerik negatif SimpleCuan FX, dimulai -100.
   - CRON_SECRET = rahasia acak panjang untuk endpoint scheduler. Jika sudah ada, pertahankan nilai lama.
   Pertahankan ORLENA_CHAT_ID (SimpleCuan Chat), ORLENA_TOKEN, ORLENA_USERNAME, ORLENA_WEBHOOK_SECRET, ORLENA_CODE_KEY dan DATABASE_URL yang sudah ada. Redeploy setelah mengubah environment.
6. Masuk ke halaman admin situs > OrlenaBot > Pasang webhook sekali lagi, supaya callback_query diterima. Pengaturan bot harus Aktif. Webhook lama yang hanya menerima message, chat_member tidak akan menerima klik tombol.
7. Jadwalkan satu pemanggilan GET setiap menit dari scheduler eksternal yang mendukung custom header:
   URL https://simplecuanid.com/api/telegram-fx
   Header Authorization: Bearer NILAI_CRON_SECRET
   Jangan taruh CRON_SECRET di URL, commit, atau screenshot. Vercel Hobby Cron tidak mendukung interval per menit. Vercel cron berita yang lama tidak berubah.
   Alternatif: jika sudah menjalankan scripts/golden-worker.mjs sebagai proses eksternal, perbarui worker dan berikan ORLENA_FX_CHAT_ID, ORLENA_CHAT_ID, ORLENA_TOKEN di environment worker. Worker tersebut mengirim ke FX setiap siklus setelah board diperbarui, sehingga scheduler tambahan tidak diperlukan. Restart worker setelah update. Jangan aktifkan GOLDEN_EXTERNAL_WORKER jika worker belum benar-benar berjalan.
   Alternatif sementara dengan PC Windows yang tetap menyala: jalankan PowerShell terpisah:
   ```powershell
   $s=Read-Host 'CRON_SECRET' -AsSecureString
   $k=[System.Net.NetworkCredential]::new('', $s).Password
   while($true){try{Invoke-RestMethod -Uri 'https://simplecuanid.com/api/telegram-fx' -Headers @{Authorization=('Bearer '+$k)} -TimeoutSec 110}catch{Write-Warning 'Cek deployment/cron/database'}; Start-Sleep -Seconds 60}
   ```
   Hentikan Ctrl+C. PC mati/terminal ditutup = scheduler berhenti.

## Perilaku
- SimpleCuan Chat: welcome, moderasi, /invite, /status, /redeem dan saldo referral tetap seperti sebelumnya.
- SimpleCuan FX: hanya salinan sinyal live terbuka yang dipilih feed non-member (public_feed), dibagikan dalam 10 menit terakhir. Tidak menyiarkan arsip, yang expired atau konten khusus member. Hanya prediksi public terbaru yang sudah waktunya tayang (batas catch-up 24 jam); isi panjang diringkas ke batas Telegram.
- Promo: buka DM bot sebagai admin SimpleCuan Chat. Ketik /broadcast atau /broaadcast. Pilih Chat, FX atau Kedua grup. Klik Batal untuk menutup menu. Bot mengirim poster asli pengguna, dikonversi ke JPG, beserta caption lengkap. Menu berlaku 1 jam.
- Pengiriman memakai kunci unik per tujuan dan konten. Klik berulang tidak mengulang posting. Telegram tidak menyediakan idempotency key; error jaringan ambigu tidak otomatis diulang agar tidak terjadi spam. Status rejected (429) dapat dicoba ulang hingga 4 kali, dengan jeda minimal 30 detik. Status unknown/sending perlu pemeriksaan manual.
- Promo memerlukan file publik https://simplecuanid.com/telegram/referral-promo.jpg sudah dapat dibuka setelah deploy.
- Tidak ada penjadwalan promo otomatis. Admin memilih sendiri waktu broadcast.
- Data baru yang muncul ketika scheduler/worker mati mungkin tidak terkirim apabila sudah melewati batas kesegaran. Sinyal dan prediksi bukan jaminan profit.

## Pengujian
`node --test tests/orlena.test.mjs tests/telegram-fx.test.mjs tests/market-4650.test.mjs tests/market-4651.test.mjs`
Tes lokal menggunakan mock Telegram, tanpa token dan tanpa mengirim ke grup produksi.
Pengujian produksi: cek webhook, /fxid, /broadcast, pilih FX; pastikan foto + caption masuk. Cek satu sinyal publik baru dan satu prediksi public saat reveal; ulang panggilan cron dan pastikan tidak ada duplikat.
