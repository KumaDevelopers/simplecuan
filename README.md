# SimpleCuan

SimpleCuan menawarkan akses member mulai Rp100 ribuan untuk 10 orang. Pengunjung mendapat sinyal manual dari admin, prediksi publik, kalender dan kalkulator forex. Akun member menambah akses chart, Azusa Golden v4.6.2, indikator bawaan dan editor indikator, berita, serta prediksi khusus member.

## Menjalankan di komputer

Gunakan Node.js 24. Jalankan perintah berikut dari folder yang memuat package.json.

```text
npm ci
npm run dev
```

Buka http://localhost:3000.

## Mengaktifkan login dan menyimpan konten

1. Jalankan `db/schema.sql` di SQL Editor Neon. File ini dapat dipakai pada database Azusa Trade atau instalasi baru. Prediksi yang sudah ada tetap memiliki akses publik.
2. Jalankan `node scripts/admin-password.mjs`, lalu masukkan kata sandi admin yang dipilih. Program menampilkan hash. Salin hash tersebut ke `AZUSA_ADMIN_PASSWORD_HASH` dan URL Neon ke `DATABASE_URL`. Untuk pengembangan, isi variabel di `.env.local` dengan tanda kutip tunggal. Untuk produksi, gunakan pengaturan Environment Variables di Vercel. Simpan kedua nilai tersebut di luar Git.
3. Restart server. Buka **Masuk** dengan username `admin` dan kata sandi yang dipakai pada langkah 2.

Panel Admin dapat menambah sinyal publik dengan Entry, TP dan SL, menerbitkan prediksi publik atau khusus member, membuat akun, mengubah kata sandi member dan mencabut akses. Cabut akses untuk membebaskan slot. Akun yang dicabut bisa diaktifkan kembali dengan kata sandi baru jika ada slot. Keanggotaan dikelola manual. Tombol pendaftaran membuka kanal Telegram SimpleCuan.

## Deploy dan uji

Impor proyek ke Vercel sebagai aplikasi Next.js. Untuk self-hosting, jalankan `npm run build` lalu `npm start` melalui HTTPS. Build produksi memakai cookie aman. Preview memakai contoh untuk sinyal dan prediksi admin.

- Kalender menggunakan biquote dengan cadangan jadwal USD. Aktualitas, cakupan negara dan waktu rilis mengikuti penyedia data.
- Berita menarik judul dan tautan MIFX, Coinvestasi, Indodax Academy, TokoNews, dan CNBC Indonesia. Tautan rubrik tetap tersedia jika feed sumber sedang bermasalah.
- Kalkulator memakai mata uang kuotasi dan langkah lot 0,01. Sesuaikan nilai pip dengan kontrak broker.
- Chart menyediakan indikator bawaan serta editor Pine, JS dan TS. Runner C/Java memerlukan konfigurasi tambahan sesuai `.env.example`.
- Jalankan `npm test` dan `npm run build` sebelum rilis. Uji akun admin, akun member, pencabutan akses dan pengunjung setelah deploy.

## Prediksi terjadwal dan riwayat

Untuk database yang sudah menjalankan skema SimpleCuan Member, cukup jalankan `db/prediction-workflow.sql`. Gunakan `db/schema.sql` untuk pemasangan baru. Prediksi lama tetap bisa dibaca dan dinilai setelah jadwal rilisnya.

Di **Panel Admin → Prediksi news**, isi nama rilis, waktu rilis data, jam tayang prediksi, arah, dan jenis akses. Kedua waktu menggunakan WIB. Setiap prediksi publik baru menggantikan kartu publik sebelumnya. Arah dan analisis dikirim ke pengunjung atau member setelah jam tayang. Admin dapat menilai **Valid** atau **Gagal** setelah kedua jadwal lewat. Statistik publik mencakup riwayat publik yang sudah dinilai. Statistik member juga mencakup prediksi khusus member.

## Kalender dan harga

Kalender produksi memuat biquote lewat `/api/agenda`, dengan jadwal resmi BLS sebagai cadangan. BLS menyediakan jadwal USD tanpa nilai aktual atau konsensus. Jika kedua sumber gagal, aplikasi menampilkan status gagal. Preview menampilkan feed biquote atau salinan jadwal BLS bertanggal untuk cakupan yang tertera.

Kalkulator **Profit & risiko** memakai harga tengah terakhir dari biquote, dengan waktu quote dan penanda pasar tutup atau data tertunda. Entry, TP, SL dan lot bisa diisi manual. Kalkulator **Ukuran lot** menggunakan saldo dan nilai pip dalam mata uang kuotasi instrumen. Nilai pip per lot bisa disesuaikan dengan spesifikasi broker.

## Hasil sinyal dalam pip

Untuk instalasi SimpleCuan yang sudah ada, jalankan `db/signal-results.sql` di Neon. Pada panel **Sinyal gratis**, isi hasil sinyal yang telah selesai. Nilai positif tampil hijau, nilai negatif tampil merah, dan 0 menandakan break-even. Simpan kolom kosong untuk menghapus label hasil. Azusa Golden mengisi label hasil berdasarkan entry dan exit yang tercatat. Instrumen yang memakai satuan harga menampilkan hasil berdasarkan mata uang kuotasinya.

Filter **Minggu ini** mencakup Senin sampai Minggu berdasarkan WIB.


### Market news preview
Click a headline for a short publisher-provided preview and the source link. 36 configured sources, with real availability counts. See [News preview update](docs/NEWS-PREVIEW-UPDATE.md). No database migration required.

### Membership, promo packages and session reasons
Latest existing deployments must apply `db/membership.sql` before pushing the new version, then run `db/membership-verify.sql`. See [membership update](docs/MEMBERSHIP-UPDATE.md) for optional Midtrans and AI news summary environment variables and the test-branch integration checks. Existing accounts remain non-expiring until admin sets their duration.


### News and promo display refinement
See [docs/NEWS-PROMO-REFINEMENT.md](docs/NEWS-PROMO-REFINEMENT.md) for article extraction, optional AI summaries, theme-aware scrollbars and exact savings. No additional SQL migration is required after membership migration.

## News archive (7 days)

Apply `db/news-archive.sql` before deploying the 7-day news archive. See [NEWS-ARCHIVE-7-DAYS](docs/NEWS-ARCHIVE-7-DAYS.md).

## Pembelian member dengan DOKU

Update terbaru menyediakan pendaftaran setelah pembayaran DOKU terverifikasi, perpanjangan akun, dan animasi logo saat logout. Ikuti [panduan DOKU dan aktivasi member](docs/DOKU-CHECKOUT-UPDATE.md), termasuk migrasi `db/doku-checkout.sql`, verifikasi `db/doku-verify.sql`, dan pengaturan Vercel. Simpan Secret Key hanya di Environment Variables server. Uji sandbox dengan database terpisah sebelum produksi.
