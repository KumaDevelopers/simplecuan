"use client";
import {BellRing,ChartNoAxesCombined,Settings2} from 'lucide-react';
export const updates=[{id:'workspace-4668',title:'Notifikasi Workspace dan Azusa Premium 4.6.68',date:'22 Desember 2026',changes:[
 {Icon:BellRing,title:'Empat menu dengan penanda baru',body:'Angka di kanan Info Update, Prediksi News, Signal Market dan Berita pasar menunjukkan jumlah item baru di browser ini. Buka menu untuk menandainya sudah dibaca.'},
 {Icon:Settings2,title:'Kenali notifikasi dari suaranya',body:'Suara aktif otomatis. Setiap kategori punya nada sendiri. Pemberitahuan hilang setelah 5 detik atau saat Anda menekan ×. Prediksi publik juga memberi tanda kepada pengunjung saat tayang.'},
 {Icon:ChartNoAxesCombined,title:'Azusa Premium 4.6.68 (eksperimen)',body:'Sinyal forex baru memakai seleksi 4.6.67 dengan arah dibalik, sebagai order limit. TP memakai jarak SL lama dan SL memakai jarak TP lama, sehingga SL lebih jauh dari TP. Uji 2012–2022 belum menunjukkan keuntungan. Sinyal dan riwayat lama tidak diubah.'}
]}];
export default function Updates(){
 return <section className="sc-updates"><div className="sc-portal-title"><div><p>WORKSPACE</p><h1>Info Update</h1></div></div>
 {updates.map(u=><article className="panel" key={u.id}><small>{u.date}</small><h2>{u.title}</h2>
 {u.changes.map(({Icon,title,body})=><div className="sc-change" key={title}><span><Icon size={21}/></span><div><h3>{title}</h3><p>{body}</p></div></div>)}</article>)}</section>
}
