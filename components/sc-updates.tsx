"use client";
import {BellRing,ChartNoAxesCombined,Settings2} from 'lucide-react';
export const updates=[{id:'market-audio-password-4655-dec22',title:'Signal Market dan suara notifikasi',date:'22 Desember 2026',changes:[
 {Icon:ChartNoAxesCombined,title:'Forex 4.6.55 di Signal Market',body:'Hasil simulasi Forex 22 Desember tampil langsung di rekap Gabungan. Pilih LIVE untuk memeriksa riwayat asli. Sinyal baru memakai momentum H1 4.6.55.'},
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
