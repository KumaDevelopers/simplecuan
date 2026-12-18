# OrlenaBot untuk SimpleCuan 4.6.47 FULL

Paket FULL berisi bot Telegram, dashboard dan klaim akses 7 hari, perbaikan Gold serta optimasi CPU untuk situs SimpleCuan yang sudah memakai Neon, akun member dan deployment Vercel. Gunakan supergroup diskusi SimpleCuan Chat, termasuk grup diskusi yang terhubung ke channel. Pilih ID grup diskusinya.

## 1. BotFather dan grup

1. Buka https://t.me/BotFather dari Telegram, ketik /newbot dan beri nama OrlenaBot. Coba username OrlenaBot. Jika sudah dipakai, gunakan username tersedia yang berakhir dengan bot. Simpan token secara privat. Jangan menaruhnya di Git, tangkapan layar, browser URL, atau variabel NEXT_PUBLIC.
2. Tambahkan bot ke SimpleCuan Chat sebagai admin. Beri izin mengundang anggota, membatasi anggota, menghapus pesan dan menyematkan pesan. Pastikan grup mendukung supergroup. Bot memakai tautan undangan yang dibuatnya sendiri.
3. Untuk mencari ID grup dengan bot baru, ekstrak ZIP dan jalankan PowerShell dari folder hasil ekstraksi dengan Node.js 22 atau 24. Kirim /start@OrlenaBot ke grup (sesuaikan username), lalu gunakan perintah berikut sebelum memasang webhook. Token disembunyikan saat ditempel. Pilih ID yang cocok dengan nama grup.

```powershell
$secret = Read-Host 'Token BotFather' -AsSecureString
$env:ORLENA_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
try { node scripts/orlena-setup.mjs } finally { Remove-Item Env:ORLENA_TOKEN }
node scripts/orlena-setup.mjs
```

Perintah terakhir menghasilkan dua rahasia acak secara lokal. Simpan di pengelola sandi. Jangan mengirim hasilnya ke orang lain.

## 2. Database dan Vercel

1. Buka Neon SQL Editor di database produksi yang sama dengan DATABASE_URL SimpleCuan. Jalankan seluruh isi db/orlena.sql sekali. File ini dapat dijalankan ulang dan memakai tabel member serta reservasi slot pembayaran yang sudah ada. Untuk database kosong, siapkan skema aplikasi yang ada terlebih dahulu dengan db/schema.sql.
2. Di Vercel → Project → Settings → Environment Variables, tambahkan variabel berikut ke Production. Pertahankan DATABASE_URL dan AZUSA_ADMIN_PASSWORD_HASH yang sudah ada.

| Nama | Nilai |
|---|---|
| ORLENA_TOKEN | Token BotFather |
| ORLENA_USERNAME | Username Telegram tanpa @, default OrlenaBot |
| ORLENA_CHAT_ID | ID supergroup negatif yang diawali -100 |
| ORLENA_WEBHOOK_SECRET | Rahasia pertama untuk memverifikasi webhook, gunakan nilai dengan nama ini dari skrip |
| ORLENA_CODE_KEY | Kunci rahasia kedua untuk menerbitkan ulang kode yang belum diklaim. Simpan tetap sama selama masih ada kode aktif |

3. Tempatkan ZIP FULL dan CMD FULL 4.6.47 dalam satu folder Windows. Jalankan CMD dengan Git dan Node.js tersedia (lihat RELEASE-4647.md). Skrip memeriksa patch gabungan, menjalankan tes dan meminta konfirmasi Y/N sebelum satu push. Atur environment Production sebelum push agar tidak perlu deploy kedua kali.
4. Masuk sebagai admin di https://simplecuanid.com/admin?tab=orlena. Klik **Pasang webhook**. Ini memasang menu bot dan webhook di https://simplecuanid.com/api/orlena. Pastikan URL ini langsung dapat diakses Telegram tanpa redirect atau proteksi login Vercel. Satu token hanya memakai satu webhook. Hindari memasang dari deployment preview.
5. Atur target awal 5, pesan sambutan, /start, /rules, pesan kode, teks tombol dan URL HTTPS. Jika grup boleh diakses publik, isi tautan umum grup agar tampil di /paket. Untuk grup privat biarkan kosong. Aktifkan bot lalu simpan. Tombol pengumuman mengirim pesan langsung ke grup sesudah konfirmasi.

## 3. Cara memakai

- Di /paket, klik promo Selamat! untuk masuk halaman /paket/gratis. Instruksi undangan dan formulir klaim ada di halaman tersebut. Kode lama tetap berlaku. Tidak ada perubahan database dari 4.6.43.
- Perintah /invite, /status, /redeem, /start, /help dan /rules dapat diketik di grup diskusi; semua hasil dikirim secara pribadi. Jika belum pernah menekan Start, bot hanya memberi petunjuk umum di grup. Pengumuman dan welcome tetap publik. Perintah moderator hanya untuk admin grup berizin, dan hasil moderasi dikirim secara pribadi.

- Pengundang harus anggota grup dan menekan Start di chat pribadi bot. Ketik /invite untuk menerima tautan unik, lalu bagikan lewat tombol Telegram.
- Teman baru harus bergabung lewat tautan tersebut. Klik, akun bot, diri sendiri, dan masuk berulang tidak memberi kredit baru. Satu akun Telegram hanya dapat terhubung ke pengundang pertama yang tercatat. Pengguna yang keluar tidak dihitung saat di luar grup. Masuk kembali hanya memulihkan kredit awal yang belum dipakai. Bot tidak dapat mengenali semua mantan anggota dari masa sebelum webhook aktif atau memastikan setiap akun dimiliki orang berbeda.
- /status menampilkan jumlah yang bisa dipakai. /redeem menukar 5 undangan aktif menjadi satu kode SCID-. Sisa undangan tersimpan. Jika kode belum diklaim, /redeem mengirim kode yang sama lewat chat pribadi. Bila pesan gagal, buka chat pribadi, tekan Start dan ketik /redeem lagi. Di grup gunakan /redeem@OrlenaBot bila ada beberapa bot.
- Kode adalah rahasia sekali pakai. Akun pertama yang berhasil mengklaim akan mendapat akses. Buka https://simplecuanid.com/paket/gratis#kode-unik. Masuk dahulu untuk memperpanjang akun. Pengguna baru dapat menentukan username dan kata sandi lalu masuk melalui /masuk. Akun aktif mendapat tambahan 168 jam dari waktu berakhir, akun kedaluwarsa mulai dari saat klaim. Akun permanen tidak menghabiskan kode. Jika 10 slot sudah terisi atau dipesan, kode tetap dapat digunakan setelah slot tersedia.
- Admin grup membalas pesan dengan /mute 30 (menit), /unmute, /kick (boleh kembali), /ban, /unban, /pin atau /del. /announce teks mengirim pengumuman. /help menampilkan bantuan. Admin anonim perlu memakai identitas pribadinya agar peran bisa diverifikasi.
- Saat bot dinonaktifkan, perintah dan sambutan berhenti. Status masuk/keluar tetap dicatat tanpa kredit baru agar saldo tidak keliru. Kode lama tetap bisa diklaim. Database menyimpan ID Telegram, tautan pribadi, status keanggotaan, sidik kode dan pengguna yang mengklaim. Batasi akses database dan dashboard.

## 4. Uji sebelum dibuka ke umum

Di grup pengujian dengan bot dan database terpisah, tetapkan target 1. Uji satu teman baru, /status, /redeem dua kali, klaim, lalu coba gunakan lagi kode yang sama. Pastikan klaim kedua gagal. Uji perpanjangan akun aktif, lalu kembalikan target menjadi 5. Jangan menghubungkan token pengujian ke grup produksi.

Tes lokal dari folder ekstraksi memakai npm ci, npm test dan npm run build. Tes database terisolasi memakai npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3 lalu node scripts/test-orlena.mjs. Simulasi ini tidak mengirim pesan Telegram.

Dokumentasi Telegram tersedia di https://core.telegram.org/bots/api dan https://core.telegram.org/bots/features#botfather.
