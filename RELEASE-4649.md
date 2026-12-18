# SimpleCuan 4.6.49

Winrate 60% hanya target pemantauan. WR hari ini, kemarin dan 20 hasil terakhir tidak menghentikan rilis Golden, Premium ataupun pilihan publik. Sinyal baru dapat mengubah WR ketika selesai. Riwayat kerugian tetap dihitung. Batas neto 50 pip untuk publik, batas posisi terbuka, validitas feed dan pemeriksaan risiko tetap berlaku.

## Upgrade

- Jika 4.6.48 sudah berjalan, gunakan ZIP dan CMD 4.6.49 dalam satu folder. Tidak ada migrasi baru. Jika masih 4.6.47 atau sebelumnya, jalankan db/market-4648.sql dari ZIP sekali pada Neon sesuai panduan instalasi 4.6.48. Gunakan hanya CMD terbaru untuk push.
- Buka DEPLOY-SimpleCuan-4649-FULL.cmd. Periksa hasil tes dan perubahan sebelum mengonfirmasi push. Periksa deployment, /portal/golden, chart BTC dan forex, serta /sinyal. Jika GOLDEN_EXTERNAL_WORKER=1, perbarui juga kode pada worker dan mulai ulang. Tunggu siklus pembaruan berikutnya.
- Tidak ada perubahan akun, kuota atau data historis secara otomatis. Dokumen versi sebelumnya menjelaskan versi lama. Ketentuan jeda berdasarkan WR tidak berlaku lagi.

## Perubahan seleksi

BTC M5, M15, M30 mengecek volume lemah disertai konflik arah atau pergerakan tidak terarah, impuls yang sudah ekstrem dengan lonjakan volume, dan SL di atas 2,5 ATR yang memerlukan dua konfirmasi tren lebih tinggi. Hanya data yang sudah diketahui saat keputusan dipakai. Berlaku untuk setup baru sejak pemindaian versi ini. Batas BTC M5 60/30 pip tetap berlaku.

Premium memeriksa kelanjutan penutupan M15, lokasi close pada 35% ujung candle searah, dan dukungan H1 atau H4. Uji perilaku memakai data sintetis. Belum ada angka akurasi forex baru yang tervalidasi. Gold memakai strategi teknikal sebelumnya dengan pembatas WR dihapus.

## Replay teknikal BTC

Perbandingan memakai data candle dan biaya yang sama, tanpa jeda berbasis WR. Baseline memakai batas BTC M5 versi 4.6.48. Kolom baru menambah aturan seleksi BTC 4.6.49. Jumlah sinyal terbit mencakup limit yang belum selesai dan yang batal.

| Snapshot | Rilis lama → baru | Menang/selesai lama → baru | WR lama → baru | Net R lama → baru |
|---|---:|---:|---:|---:|
| November | 19 → 18 | 4/11 → 3/10 | 36,4% → 30,0% | −0,53 → −1,00 |
| check464 | 75 → 75 | 15/25 → 14/22 | 60,0% → 63,6% | +5,96 → +8,20 |
| 1796805740 | 74 → 74 | 17/27 → 16/24 | 63,0% → 66,7% | +6,13 → +8,13 |
| 1797058586 | 68 → 66 | 14/20 → 13/19 | 70,0% → 68,4% | +7,53 → +5,89 |
| Diagnostik 1797603597 | 65 → 65 | 9/14 → 10/14 | 64,3% → 71,4% | +7,36 → +8,45 |

Periode tumpang tindih dan beberapa dipakai untuk memilih aturan. Jangan dijumlahkan atau dianggap validasi independen. Hasil 14 posisi dari rekonstruksi candle berbeda cakupan dari empat hasil pada 17 Desember WIB dan dari riwayat gabungan. Riwayat asli 17 Desember tetap 1/4. Tidak ada jaminan 60% atau peningkatan pada data baru. Untuk memeriksa ulang jalankan perintah berikut dari root proyek dengan Node.js 24.

```sh
node scripts/audit-4649.mjs /path/Golden-Diagnostic-BTCUSDT-1797603597.json
```

Tanpa argumen, empat sampel bawaan tetap dapat diuji. Bagian Static screen hanya memeriksa kelayakan entri lama memakai jarak awal tanpa pengganti dan tidak mengukur replay versi baru.
