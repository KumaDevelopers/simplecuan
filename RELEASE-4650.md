# SimpleCuan 4.6.50 · Riwayat Signal Market

## Instalasi

1. Jalankan market-4650.sql di Neon SQL Editor pada database yang dipakai DATABASE_URL sebelum push. Salinan identik ada di db/market-4650.sql. Skrip boleh dijalankan ulang dan tidak menghapus riwayat. Tabel sc_golden_shared dari instalasi Golden sebelumnya tetap diperlukan.
2. Simpan ZIP dan CMD 4.6.50 di folder yang sama dengan nama asli. Jalankan CMD di Windows dengan Node 22 atau 24 dan Git. Periksa perubahan sebelum memilih Y untuk commit dan push ke main. Jika proyek masih di versi sebelum OrlenaBot, ikuti juga persiapan bot dalam RELEASE-4647.md.
3. Bila menggunakan GOLDEN_EXTERNAL_WORKER=1, perbarui worker dengan kode yang sama dan mulai ulang. Setelah pembaruan, jangan jalankan worker versi lama bersamaan. Tanpa worker, pembaruan mengikuti aktivitas halaman atau pemicu seperti versi sebelumnya.
4. Setelah deploy, buka /portal/golden. Pilih periode, pair, timeframe dan dasar tanggal. Klik nama bulan di Rekap tiap bulan untuk membuka hasil bulan tersebut.

## Cara menghitung

- Harian mengikuti WIB. Mingguan mengikuti Senin–Minggu. Pilih tanggal mana pun pada minggu yang diinginkan. Bulanan memakai bulan kalender dan bisa berpindah tahun. Tabel rekap menampilkan bulan yang memiliki data sesuai pair, timeframe, dan dasar tanggal.
- Dasar bawaan adalah tanggal selesai. Pilihan tanggal rilis dan aktivasi tetap tersedia. Posisi tanpa waktu aktivasi tidak masuk perhitungan berdasarkan tanggal aktivasi. Gunakan Semua untuk melihat posisi yang masih aktif.
- WR dihitung dari jumlah menang dibagi seluruh posisi selesai dengan hasil pip, termasuk cut. Cancel dan data terputus tidak masuk pembagi. Neto adalah penjumlahan pip bertanda. Rekap menggabungkan observasi virtual dan simulasi yang sudah dipadankan seperti versi sebelumnya.
- Detail dipertahankan selama tiga bulan kalender berjalan dihitung dari tanggal selesai WIB. Pada 18 Desember, tanggal 18 September masih memiliki detail. Tanggal sebelumnya hanya menyimpan hasil agregat. Jika tanggal tidak ada pada bulan tujuan, digunakan tanggal terakhir bulan itu. Posisi terbuka tetap dipantau sampai selesai.
- Pada pembaruan server berikutnya, ringkasan hasil tersimpan ke sc_market_results dalam transaksi yang sama dengan penghapusan detail dari Signal Market. Arsip tidak memuat ID sinyal, entry, level harga, arah atau jam. Hanya anggota yang dapat mengakses rekap. Permintaan arsip terpisah dari polling rutin dan tidak menjalankan kalkulasi sinyal.
- Salinan diagnostik yang sudah diunduh dan cadangan terpisah tidak diubah. Data lama yang sudah hilang dari versi sebelumnya tidak otomatis pulih. Riwayat yang tersedia saat pembaruan menjadi titik awal.
