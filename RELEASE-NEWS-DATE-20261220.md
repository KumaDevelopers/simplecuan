# Pembaruan SimpleCuan - 20 Desember 2026

## Halaman sinyal gratis (non-member)
- Menghilangkan label "Target neto 50 pip per hari WIB".
- Menghilangkan indikator "Sisa ... pip" dan "Target tercapai" pada ringkasan publik.
- Tetap menampilkan tanggal dan total pip aktual; TP/SL sinyal tidak berubah.

## Berita pasar (member)
- Menambah filter tanggal publikasi: **7 hari terakhir**, **Hari ini**, **Kemarin**, dan pemilih **Tanggal**.
- Menghitung hari berdasarkan zona waktu **WIB (Asia/Jakarta)**.
- Filtering dilakukan di database sebelum pagination (8 artikel per halaman), dan dapat digabung dengan pencarian, sumber, dan kategori.
- Pemilih tanggal dibatasi oleh arsip yang memang tersedia: **7 x 24 jam terakhir**. Tanggal pada hari paling lama mungkin hanya berisi sebagian hari.
- Filter tanggal dikirim sebagai query `date=YYYY-MM-DD` ke `/api/kabar`, divalidasi di server, dan tetap mempertahankan batas retensi 168 jam.

## Deploy
- Letakkan `SimpleCuan-NewsFilter-20261220.zip` dan `Push-SimpleCuan-NewsFilter.cmd` di `D:\Downloads`.
- Jalankan `cd /d D:\Downloads && call Push-SimpleCuan-NewsFilter.cmd` di Command Prompt.
- CMD mengekstrak ZIP, memperbarui checkout branch `main` dari repository, menjalankan `robocopy`, commit, dan push.
- Tidak memerlukan SQL migrasi atau environment variable baru pada Vercel.
- Git for Windows dan otentikasi GitHub diperlukan di komputer pengguna. Proses push tidak dilakukan oleh pembuat ZIP.
