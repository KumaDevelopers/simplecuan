# SimpleCuan • mesin sinyal 4.6.3

## Perilaku
LIVE dan SIM menggunakan pengaturan yang sama untuk filter tren. EMA20, EMA50, arah perubahan EMA20, jarak dalam ATR dan struktur memakai candle yang sudah tutup. Untuk intraday, mesin mengecek M5, M15, H1 dan H4 yang tersedia. Dua suara berlawanan memblokir arah akhir. Penembusan struktur yang berlawanan juga bisa memblokir entry.

Gold mempertahankan pemicu reverse M15, M30 dan H1. Arah akhir harus didukung sedikitnya satu timeframe, lolos filter tren, dan sesuai badan candle aktivasi. Batas toleransi close di sisi yang salah dari pemicu sebesar 0,1 ATR. Pemicu lama yang belum terisi dihentikan saat migrasi. Riwayat selesai dipertahankan.

LIMIT BUY Gold bergeser −3 USD dan SELL +3 USD (30 pip). BTC memakai −200/+200 USDT (20 pip). Pada reverse, offset berlaku di pemicu asal. Harga masuk market virtual mengikuti close aktivasi. Sinyal tambahan dari breakout konsolidasi atau pantulan EMA20 memakai limit langsung, dua timeframe searah dan konfirmasi M5 untuk intraday. Sinyal tanpa fill tidak dihitung sebagai kemenangan.

Gold memeriksa tumpang tindih antar-timeframe di zona searah. BTC memprioritaskan timeframe lebih tinggi jika waktu terbit sama dan jarak entry paling jauh setengah ATR terkecil. Untuk limit langsung, setelah rugi ada jeda 90 menit di timeframe, arah dan zona yang sama dalam jarak satu ATR.

## Reproduksi
Gunakan Node.js 24 dari root proyek.

    npm ci
    npm test
    npm run build
    node scripts/audit-trend.mjs > audit-lokal.json
    node scripts/audit-trend.mjs tests/fixtures/november-btc.json > november-lokal.json

Untuk evaluasi lain, berikan satu atau beberapa jalur file Golden Diagnostic JSON sebagai argumen. File pertama per instrumen menentukan awal jendela (default tujuh hari sebelum snapshot pertama). Jalankan sampel terpisah bila waktunya berjauhan.

## Cakupan dan keterbatasan
TREND-AUDIT.json memakai tujuh snapshot OHLC dari diagnostik pengguna, rentang pelaporan 2–12 Desember 2026 WIB. Data terakhir Gold pukul 07.57 dan BTC 13.56 WIB pada 12 Desember. Cakupan candle tidak kontinu. Gold membawa checkpoint dari satu snapshot ke berikutnya. BTC menyimpan ID pertama dan memperbarui hasil terbuka hanya jika level masih sama. Hasil lama dicocokkan dengan kode ZIP awal. TREND-NOVEMBER.json memakai snapshot BTC bawaan tanggal 16–23 November untuk pengujian terpisah.

Winrate = jumlah posisi dengan R bersih positif dibagi semua posisi selesai dengan R diketahui, termasuk BE. Hari mengikuti waktu penyelesaian WIB. R mengukur hasil terhadap risiko awal tiap posisi. Cut profit sangat kecil tetap positif sesuai aturan aplikasi. Satu cut Gold bernilai +0,00074R. Jika dianggap BE, Gold Desember menjadi 7/10. Pending, aktif, batal dan tanpa kepastian hasil dikeluarkan. Pemicu reverse tersembunyi yang belum menjadi transaksi tidak masuk jumlah sinyal publik.

Desember dipakai untuk pengembangan dan evaluasi. Hasil rentan terhadap penyesuaian berlebih dan ukuran sampel kecil. Replay teknikal memakai biaya model, tanpa kalender berita historis lengkap, tick broker, atau eksekusi akun. Hasil November BTC hanya 1/3 pada kedua versi. Target harian dan peningkatan frekuensi belum terbukti. Lakukan uji maju SIM dengan data baru sebelum penggunaan LIVE.
