"use client";
import {BellRing,ChartNoAxesCombined,Settings2} from 'lucide-react';
export const updates=[{id:'xrp-r7-dec26',title:'XRP mulai dari M15',date:'26 Desember 2026',changes:[{Icon:Settings2,title:'Filter entry XRP',body:'Azusa Golden melewati entry XRP M5. Riwayat SIM XRP telah disesuaikan hingga 26 Desember pukul 08.55 WIB. Riwayat LIVE tetap asli.'}]},{id:'exit-r4-dec26',title:'Exit ETH, SOL dan XRP diperbarui',date:'26 Desember 2026',changes:[
 {Icon:Settings2,title:'TP atau SL tanpa trailing',body:'Sinyal baru ETH, SOL dan XRP ditahan sampai TP atau SL, tanpa trailing dan tanpa cut loss struktur. Kerugian per posisi bisa mencapai SL penuh. Target ETH dan XRP lebih dekat. Riwayat SIM mengikuti aturan ini jika candle tersedia. Catatan LIVE tetap asli.'}
]},{id:'quarter-r3-dec26',title:'Target kuartalan dan metode ETH, SOL, XRP',date:'26 Desember 2026',changes:[
 {Icon:ChartNoAxesCombined,title:'Prediksi Market per kuartal',body:'Target swing Q1 sampai Q4 2027 beserta rentangnya, dihitung dari candle mingguan. Ini proyeksi statistik, bukan jaminan harga.'},
 {Icon:Settings2,title:'Metode baru ETH, SOL dan XRP',body:'Tiap pair punya saringan entry sendiri sesuai tren, volume dan timeframe. Jumlah sinyal lebih sedikit. Hasil uji memakai data pendek dan tidak menjamin hasil berikutnya.'},
 {Icon:BellRing,title:'BNB dan DOGE dihentikan',body:'Signal BNBUSDT dan DOGEUSDT tidak lagi ditampilkan. Crypto Golden kini BTC, ETH, SOL, XRP dan ADA.'}
]},{id:'market-indep-dec26',title:'Prediksi harga dan diagnostik',date:'26 Desember 2026',changes:[
 {Icon:ChartNoAxesCombined,title:'Prediksi Market mandiri',body:'Target harian dan mingguan mengikuti harga, volatilitas, kalender ekonomi AS dan DXY. Angka pada menu menandai pembaruan yang belum dibuka.'},
 {Icon:Settings2,title:'Unduh data trading',body:'Signal Market menyediakan dua file JSON terpisah untuk Golden dan Premium. Di chart, gunakan tombol diagnostik untuk pair terpilih.'}
]},{id:'azusa-dec26',title:'Azusa Golden dan Prediksi Market',date:'26 Desember 2026',changes:[
 {Icon:ChartNoAxesCombined,title:'Pair crypto',body:'BTC, ETH, SOL, XRP dan ADA memakai metode Golden. Entry, TP dan SL mengikuti harga dan volatilitas tiap pair.'},
 {Icon:ChartNoAxesCombined,title:'Prediksi Market',body:'Lihat arah dan target D1 atau W1 saat tren harga sejalan dengan data makro.'},
 {Icon:BellRing,title:'Suara berbeda untuk hasil',body:'Pending tetap senyap. Sinyal aktif, hasil posisi dan prediksi market punya nada masing-masing.'},
 {Icon:Settings2,title:'Rekap sejak 1 Desember',body:'LIVE dan SIM digabung. Pilih pair dan periode untuk melihat winrate di samping profit.'}
]},{id:'market-audio-password-4655-dec22',title:'Signal Market dan suara notifikasi',date:'22 Desember 2026',changes:[
 {Icon:Settings2,title:'Volume sesuai perangkat',body:'Buka Suara untuk mengatur volume, mengaktifkan suara, atau menguji nada setiap kategori.'},
 {Icon:Settings2,title:'Ubah password akun',body:'Ikon pengaturan di samping profil membuka formulir ubah password. Password lama diperlukan untuk konfirmasi.'}
]}, {id:'workspace-4655-restore',title:'Notifikasi Workspace dan Azusa Premium 4.6.55',date:'22 Desember 2026',changes:[
 {Icon:BellRing,title:'Empat menu dengan penanda baru',body:'Angka di kanan Info Update, Prediksi News, Signal Market dan Berita pasar menunjukkan jumlah item baru di browser ini. Buka menu untuk menandainya sudah dibaca.'},
 {Icon:Settings2,title:'Kenali notifikasi dari suaranya',body:'Suara aktif otomatis. Setiap kategori punya nada sendiri. Pemberitahuan hilang setelah 5 detik atau saat Anda menekan ×. Prediksi publik juga memberi tanda kepada pengunjung saat tayang.'},
 {Icon:ChartNoAxesCombined,title:'Azusa Premium 4.6.55',body:'Sinyal Forex kembali mengikuti momentum H1 pukul 13.00–19.00 WIB dengan order stop. Replay SIM menggunakan versi 4.6.55. Order LIVE sebelumnya tetap mengikuti aturan awal.'}
]}];
export default function Updates(){
 return <section className="sc-updates"><div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Info Update</h1></div></div>
 {updates.map(u=><article className="panel" key={u.id}><small>{u.date}</small><h2>{u.title}</h2>
 {u.changes.map(({Icon,title,body})=><div className="sc-change" key={title}><span><Icon size={21}/></span><div><h3>{title}</h3><p>{body}</p></div></div>)}</article>)}</section>
}
