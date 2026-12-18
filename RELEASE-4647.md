# SimpleCuan 4.6.47 FULL — langsung dari 4.6.42
Paket menggabungkan 4.6.43–4.6.46 dan optimasi CPU 4.6.47. Versi UI 4.6.47, strategi XAUUSD 4.6.46 dan BTC 4.6.31 tetap sama. Riwayat LIVE tidak ditulis ulang.

## Persiapan sebelum push
1. Windows: Git, Node.js 22 atau 24, PowerShell, akses push normal ke KumaDevelopers/simplecuan main. Unduh ZIP FULL, CMD deployment, CMD setup bot serta SQL Orlena; simpan di satu folder.
2. Buat OrlenaBot di @BotFather dan tambahkan ke supergroup SimpleCuan Chat sebagai admin (invite, restrict, delete, pin). Kirim /start@username_bot di grup. Jalankan SETUP-OrlenaBot-4647.cmd untuk mendapatkan username dan ID grup serta membuat dua secret. Helper tidak memasang webhook dan tidak menyimpan token ke disk. Jangan buat secret baru jika sudah punya kode redeem aktif.
3. Di Neon SQL Editor, pilih database produksi yang sama dengan DATABASE_URL. Jalankan SQL-OrlenaBot-4647.sql (isi sama dengan db/orlena.sql). Ini migrasi tambahan yang aman dijalankan ulang pada skema SimpleCuan 4.6.42. Jangan reset database atau jalankan skema kosong ulang.
4. Masukkan lima ORLENA_* ke Vercel Production: ORLENA_TOKEN, ORLENA_USERNAME, ORLENA_CHAT_ID, ORLENA_WEBHOOK_SECRET, ORLENA_CODE_KEY. Pertahankan environment lama, khususnya DATABASE_URL, AZUSA_ADMIN_PASSWORD_HASH, DOKU_CLIENT_ID, DOKU_SECRET_KEY, DOKU_MODE, SIMPLECUAN_URL. GOLDEN_EXTERNAL_WORKER tetap kosong kecuali worker luar sudah berfungsi.
5. Saat Vercel dapat melakukan deploy, jalankan DEPLOY-SimpleCuan-4647-FULL.cmd. Ini mengkloning main ke folder sementara, memverifikasi SHA256 ZIP, memilih patch gabungan yang kompatibel, menjalankan tes terpilih, menampilkan perubahan dan meminta Y sebelum satu commit dan push. Tidak ada force push. Jika repo berbeda, hentikan dan periksa log.
6. Tunggu deployment Vercel sukses. Masuk ke https://simplecuanid.com/admin?tab=orlena, klik Pasang webhook, aktifkan bot, welcome, referral, moderation, isi pesan dan target 5, simpan. Halaman klaim: https://simplecuanid.com/paket/gratis.
7. Uji /invite, /status, /redeem (hasil privat), satu kali klaim, percobaan klaim ulang, serta perpanjangan. Gunakan grup/database pengujian bila memungkinkan. Jangan menampilkan token atau secret. Pantau penggunaan CPU Vercel.

## Catatan
- Installer FULL hanya mengubah source repository. Tidak otomatis mengubah database, env, akun Vercel, atau Telegram.
- Vercel yang masih pause tidak otomatis aktif karena instalasi ini.
- Mode external worker opsional dijelaskan dalam CPU-4647.md. Polling tab tersembunyi dihentikan, jadi pemindaian tanpa pengunjung aktif memerlukan pemicu yang sudah ada atau external worker.
- Near-TP protection diuji dengan diagnostic asli 17 Des: -30.6 pips SL menjadi +22.4 pips CUT PROFIT pada replay. Hasil historis simulasi tidak menjamin winrate.
- Untuk rollback source, revert commit gabungan pada GitHub; jangan hapus tabel bot atau ubah secret secara sembarangan.
