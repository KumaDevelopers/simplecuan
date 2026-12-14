# SimpleCuan 4.6.4

## Hasil replay 2–12 Desember 2026 WIB

| Pair | Versi | Terbit | Terisi | Selesai | TP | SL | Cut profit | Cut loss | WR | Net R |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Gold | 4.6.3 | 33 | 12 | 10 | 5 | 2 | 3 | 0 | 80% | 6,84 |
| Gold | 4.6.4 | 59 | 18 | 16 | 8 | 3 | 5 | 0 | 81,25% | 10,37 |
| BTC | 4.6.3 | 19 | 9 | 9 | 9 | 0 | 0 | 0 | 100% | 12,15 |
| BTC | 4.6.4 | 29 | 15 | 15 | 11 | 2 | 2 | 0 | 86,67% | 13,21 |

Gold mencapai 5 sinyal terbit pada 8, 9 dan 11 Desember. Enam sinyal yang terbit pada 8 Desember tidak menghasilkan fill hari itu. BTC mencapai 1 sinyal terbit dari tanggal 2 sampai 11. Data tanggal 12 berakhir pukul 07.57 WIB untuk Gold dan 13.56 WIB untuk BTC. Tidak ada hari dengan 5 TP pada satu instrumen. Tanggal 11 Gold mencatat 3 TP, 2 cut profit dan 2 SL.

Sebanyak 37 limit Gold dan 14 BTC batal. Lima hasil Gold belum dapat ditentukan dan satu posisi Gold masih aktif. Jumlah terbit mencakup pembatalan. Jumlah terisi mencakup posisi yang belum selesai. Tiap kolom harian mengacu pada waktu peristiwanya sendiri. Perhitungan WR memakai jumlah hasil dengan R positif dibagi semua posisi selesai yang hasilnya diketahui, termasuk BE. Dua cut profit Gold kurang dari 0,002R. Jika keduanya diperlakukan sebagai BE, WR Gold menjadi 11/16 atau 68,75%. Net R adalah penjumlahan hasil per unit risiko awal, tanpa ukuran posisi akun.

## Perubahan

- Gold dan BTC mendapat setup kelanjutan tren setelah koreksi dan penolakan di batas rentang 12, 24 atau 36 candle. Gold juga memeriksa retest penembusan 6 atau 10 candle intraday.
- Pemicu reverse Gold tetap diperiksa saat aktivasi. Saat struktur dan tren sudah mendukung arah awal, mesin dapat menerbitkan limit langsung. Offset awal Gold 30 pip (3 USD) dan BTC 20 pip (200 USDT) tetap berlaku. Reverse memakai harga penutupan saat aktivasi.
- Jeda setelah rugi diperluas ke timeframe Gold lain yang dikelola bersama, dengan arah sama dan jarak maksimal satu ATR dari entry sebelumnya. Sinyal yang belum terisi tetap dapat batal. Sesi 00.00–07.00 WIB dan pemeriksaan berita dipertahankan.
- Buka Azusa Golden untuk melihat target per hari secara terpisah pada LIVE dan SIM. Buka Alasan entry pada kartu untuk membaca dasarnya. Scanner berjalan selama halaman aktif. Target tidak memicu transaksi otomatis.

## Cara memeriksa

Dari root proyek gunakan Node.js 24 dan perintah berikut.

    npm ci
    npm test
    npm run build
    node scripts/audit-frequency.mjs > audit-utama.json
    node scripts/audit-frequency.mjs tests/fixtures/check464/XAUUSD.json tests/fixtures/check464/BTCUSDT.json > audit-pembanding.json
    node scripts/audit-frequency.mjs tests/fixtures/november-btc.json > audit-november.json

Untuk menguji data baru, tambahkan path file Golden Diagnostic JSON setelah nama skrip. Hasil original menggunakan kebijakan 4.6.3 dan revised memakai 4.6.4. File FREQ.json memakai tujuh snapshot yang sama dengan audit utama 4.6.3. Riwayat Gold memakai checkpoint dan BTC menjaga ID publikasi pertama. OHLC timeframe sumber digunakan jika didukung jalur replay sebelum M5 tersedia. Snapshot tidak menyediakan cakupan setiap menit sepanjang periode. Replay teknikal tidak mereplikasi keseluruhan berita, eksekusi broker ataupun biaya aktual.

Sampel utama juga dipakai saat menyetel strategi. FREQ-CHECK.json memeriksa ulang dua snapshot Desember yang waktunya tumpang tindih, sehingga tidak ditambahkan ke hasil utama. Gold mencatat 4/5 dan BTC 8/11. Pada data terpisah 16–23 November di FREQ-NOV.json, BTC mencatat 1/3 pada kedua versi. Ukuran sampel kecil dan target harian belum konsisten. Belum ada data untuk menilai 14 Desember. Uji maju SIM masih diperlukan.
