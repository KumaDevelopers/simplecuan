"use client";
import {useRef,useState} from "react";
import {ChevronLeft,ChevronRight,BellRing,ChartNoAxesCombined,Settings2} from 'lucide-react';
export const updates=[
 {id:'quarter-history-20270101',date:'1 Januari 2027',title:'Prediksi Market dan riwayat target',changes:[{Icon:ChartNoAxesCombined,title:'Target kuartal berjalan',body:'Target Q1 2027 kembali dari arsip Desember dan tetap hingga 31 Maret WIB. Buka Riwayat target di setiap market untuk melihat proyeksi lama beserta rentangnya.'},{Icon:Settings2,title:'Harga tersimpan',body:'Saat harga terlambat, kartu tetap tampil dengan waktu pencatatan terakhir. Gunakan filter Gold, Kripto atau Forex.'}]},
 {id:'gold-entry-475',date:'1 Januari 2027',title:'Azusa Golden XAUUSD v4.6.75',changes:[
  {Icon:ChartNoAxesCombined,title:'Konfirmasi zona masuk Gold',body:'M15 ke atas memerlukan skor minimal 92. Mulai H1, struktur harga pada timeframe lebih tinggi juga harus mendukung arah transaksi. Sinyal dilewati bila kedua tren pada timeframe lebih tinggi berlawanan dengan arah masuk.'},
  {Icon:Settings2,title:'Saat arah harga belum jelas',body:'Jika pergerakan di timeframe lebih tinggi kurang terarah, sistem menunggu konfirmasi candle yang lebih kuat. Jumlah sinyal dapat berkurang. Aturan baru hanya berlaku untuk kandidat baru, riwayat tetap tersimpan.'}
 ]},
 {id:'premium-six-20270101',date:'1 Januari 2027',title:'Azusa Premium kini memantau enam pair Forex',changes:[
  {Icon:Settings2,title:'NZDUSD dinonaktifkan',body:'NZDUSD tidak lagi dipindai untuk sinyal baru atau ditampilkan dalam rekap Azusa Premium. Riwayat lama tetap diarsipkan.'},
  {Icon:ChartNoAxesCombined,title:'Pair yang tetap aktif',body:'EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD dan USDCHF.'}
 ]},
 {id:'btc-h1-trail-474',date:'1 Januari 2027',title:'Azusa Golden BTCUSDT v4.6.74 · H1 Trail V2.1',changes:[
  {Icon:ChartNoAxesCombined,title:'Konfirmasi H1 sebelum masuk',body:'BTC menunggu candle H1 selesai dengan gerakan lebih besar dari ATR, volume minimal 1,2 kali rata-rata dan ATR minimal 0,5% dari harga. Saat pasar tenang, sinyal bisa lebih jarang.'},
  {Icon:Settings2,title:'Proteksi keuntungan di M5',body:'Target awal dua kali risiko setelah estimasi biaya. Setelah candle M5 ditutup dengan keuntungan minimal setengah risiko, trailing stop mengunci setengah keuntungan saat itu. Harga eksekusi bisa berbeda saat terjadi lonjakan.'},
  {Icon:BellRing,title:'Khusus posisi BTC baru',body:'Posisi lama mengikuti aturan semula sampai selesai. Riwayat tetap tersimpan. Hasil uji historis tidak menjamin keuntungan.'}
 ]},
 {id:'free-week-r14',date:'30 Desember 2026',title:'Sinyal gratis dan rekap mingguan',changes:[
 {Icon:ChartNoAxesCombined,title:'Maksimal dua sinyal per hari',body:'Target dasar 40 pip neto. Jika target belum terpenuhi, selisihnya dibawa ke hari berikutnya. Target harian tidak menjamin keuntungan.'},
 {Icon:BellRing,title:'Rekap nonmember',body:'Buka Rekap bulanan untuk melihat hasil per minggu. SimpleCuan FX dijadwalkan mengirim ringkasan Senin–Minggu setiap Minggu pukul 23.00 WIB.'}
 ]},
 {id:'market-refresh-r13',date:'30 Desember 2026',title:'Kinerja market diperbarui otomatis',changes:[
 {Icon:ChartNoAxesCombined,title:'Hasil terbaru semua pair',body:'Posisi yang baru selesai ikut masuk ke rekap harian, mingguan dan bulanan. Rekap Desember mencakup simulasi historis. Waktu mengikuti WIB.'},
 {Icon:Settings2,title:'Navigasi HP',body:'Tombol halaman Info Update kini berada di tengah layar.'}
 ]},
 {id:'market-unified-r11',date:'30 Desember 2026',title:'Kinerja bulanan dan navigasi chart',changes:[
 {Icon:ChartNoAxesCombined,title:'Satu winrate per periode',body:'Signal Market dan chart memakai rekap Desember yang sama. Gunakan Lihat semua market untuk membuka rincian lengkap.'},
 {Icon:Settings2,title:'Chart di navigasi bawah',body:'Buka chart langsung dari navigasi HP. Sentimen Market tetap tersedia di menu workspace.'}
 ]},
 {id:'azusa-swing-r10',date:'30 Desember 2026',title:'Azusa Premium v4.6.73 dan replay Desember',changes:[
 {Icon:Settings2,title:'Swing Forex H1',body:'Entry baru hanya dari H1. SL mulai 20 pip. TP lebih jauh dengan rasio sasaran 1,25–2 kali risiko setelah anggaran biaya 3 pip, sesuai konfirmasi H4, D1 dan W1. Posisi lama mengikuti aturan awal.'},
 {Icon:ChartNoAxesCombined,title:'Signal Market dan chart',body:'Bandingkan replay terbaru dengan arsip dan simulasi sebelumnya. Ketuk ringkasan Desember di chart untuk mengganti penanda. Data Gold parsial dan Forex mulai 18 Desember. Riwayat LIVE tetap tersedia.'}
 ]},
 {id:'premium-seven-r9',date:'30 Desember 2026',title:'Azusa Premium kini mencakup tujuh pair',changes:[
 {Icon:ChartNoAxesCombined,title:'EURJPY dan GBPJPY dinonaktifkan',body:'Kedua pair tidak lagi menghasilkan sinyal Premium dan dikeluarkan dari statistik serta pilihan Sentimen Market. Chart harga tetap tersedia.'},
 {Icon:Settings2,title:'Rekap dihitung ulang',body:'Rekap sejak 1 Desember menggunakan tujuh pair Forex yang masih aktif. Arsip transaksi asli tetap disimpan.'}
 ]},
 {id:"december-crypto72",title:"Kinerja bulanan dan Azusa Golden Kripto v4.6.72",date:"30 Desember 2026",changes:[
  {Icon:ChartNoAxesCombined,title:"Semua market sejak Desember 2026",body:"Buka Signal Market untuk melihat winrate, posisi selesai, TP, SL, cut profit, cut loss dan neto per pair. Pilih bulan atau kelompok market."},
  {Icon:Settings2,title:"Penyesuaian BTC dan ADA",body:"Filter volume BTC M15 dan volatilitas ADA diperbarui. ETH, SOL dan XRP tetap memakai filter per pair. Posisi lama tidak diubah."},
  {Icon:BellRing,title:"Studi Desember",body:"Pilih Studi Desember 2026 untuk melihat simulasi dan arsip yang tersedia. Hasil studi terpisah dari catatan LIVE dan SIM website."}
 ]},
 {id:"crypto71-r7",title:"Azusa Golden Kripto v4.6.71",date:"30 Desember 2026",changes:[
  {Icon:ChartNoAxesCombined,title:"Seleksi per market",body:"BTC memeriksa arah tren dan volume. ETH menyaring pergerakan mendatar. SOL menghindari impuls ekstrem. ADA dan XRP memakai batas volume dan kondisi tren masing-masing."},
  {Icon:Settings2,title:"Proteksi laba BTC dan ADA",body:"Stop dapat diketatkan setelah candle M5 berikutnya ditutup dan harga sudah memberi ruang untuk biaya. BTC menunggu enam jam setelah SL penuh."},
  {Icon:BellRing,title:"Riwayat tetap tersimpan",body:"Aturan berlaku untuk setup baru. Penyaringan dapat mengurangi frekuensi sinyal. Hasil simulasi berbeda dari hasil LIVE."}
 ]},
 {id:'sentimen-v6a-28des',title:'Sentimen Market dan XAUUSD V6-A',date:'28 Desember 2026',changes:[
  {Icon:ChartNoAxesCombined,title:'Delapan timeframe dalam satu tampilan',body:'Pilih market Azusa Golden atau Premium. Lihat rangkuman 25 penilaian teknikal dari M1 sampai W1 berdasarkan candle tertutup. Data yang terlambat ditandai.'},
  {Icon:BellRing,title:'Nada dan angka untuk perubahan sentimen',body:'Saat workspace terbuka, perubahan kategori pada market terakhir yang dipilih memicu notifikasi. Buka Sentimen Market untuk menghapus angka. Coba nada baru di menu Suara.'},
  {Icon:Settings2,title:'Azusa Golden V6-A khusus XAUUSD',body:'Sinyal baru memakai enam pola entry tambahan dan filter retest M5. Proteksi profit menunggu konfirmasi pembalikan. TP dan SL tetap berlaku. Hasil lama dipertahankan. Target lima sinyal per hari belum terbukti.'}
 ]},
 {id:"ada-m5-dec28-r3",title:"ADAUSDT menunggu konfirmasi M15",date:"28 Desember 2026",changes:[
  {Icon:ChartNoAxesCombined,title:"Cut loss pada posisi M15 dan M30",body:"Perubahan struktur M5 saja tidak lagi menutup posisi ADAUSDT yang sedang rugi. Sistem menunggu konfirmasi M15 atau struktur timeframe asal. Aturan berlaku untuk BUY dan SELL."},
  {Icon:Settings2,title:"Batas risiko tetap berlaku",body:"TP, SL dan trailing stop tetap berjalan. Menunggu konfirmasi bisa memperbesar rugi hingga SL. Riwayat LIVE yang sudah selesai tetap sama."}
 ]},
 {id:'workspace-dec28-r1',title:'Indikator, notifikasi dan Azusa Golden',date:'28 Desember 2026',changes:[
  {Icon:Settings2,title:'10 tersimpan, 5 aktif',body:'Simpan hingga 10 indikator pribadi dan gunakan maksimal 5 sekaligus per chart. Indikator lama yang melebihi batas aktif dijeda tanpa dihapus.'},
  {Icon:BellRing,title:'Notifikasi sinyal dan enam nada baru',body:'Sinyal aktif ditandai LIVE atau SIM. Buka menu untuk menghapus angka di sampingnya. Item baru berikutnya dihitung dari 1. Coba setiap nada di menu Suara.'},
  {Icon:ChartNoAxesCombined,title:'Retest XAUUSD di M5',body:'Azusa Golden memeriksa retest Fibonacci 61,8% di dekat EMA20. Sinyal tetap memerlukan konfirmasi tren, zona dan risiko. Jumlahnya bergantung pada kondisi pasar.'},
  {Icon:Settings2,title:'Arsip Info Update',body:'Setiap halaman memuat hingga lima pembaruan. Gunakan nomor halaman untuk melihat catatan sebelumnya.'}
 ]},
{id:'xrp-r7-dec26',title:'XRP mulai dari M15',date:'26 Desember 2026',changes:[{Icon:Settings2,title:'Filter entry XRP',body:'Azusa Golden melewati entry XRP M5. Riwayat SIM XRP telah disesuaikan hingga 26 Desember pukul 08.55 WIB. Riwayat LIVE tetap asli.'}]},{id:'exit-r4-dec26',title:'Exit ETH, SOL dan XRP diperbarui',date:'26 Desember 2026',changes:[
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
const pageSize=5;
export default function Updates(){
 const [page,setPage]=useState(1);
 const heading=useRef<HTMLHeadingElement>(null);
 const pages=Math.ceil(updates.length/pageSize);
 const start=(page-1)*pageSize;
 const visible=updates.slice(start,start+pageSize);
 function go(next:number){
  if(next===page||next<1||next>pages)return;
  setPage(next);
  requestAnimationFrame(()=>{
   heading.current?.focus({preventScroll:true});
   heading.current?.scrollIntoView({block:'start'});
  });
 }
 function controls(position:string){
  return <div className="release-controls">
   <span role={position==='atas'?'status':undefined}>{start+1}–{start+visible.length} dari {updates.length} pembaruan</span>
   {pages>1&&<div role="navigation" aria-label={'Halaman pembaruan '+position}>
    <button type="button" disabled={page===1} aria-label="Halaman sebelumnya" onClick={()=>go(page-1)}><ChevronLeft size={18}/></button>
    {Array.from({length:pages},(_,i)=>i+1).filter(n=>Math.abs(n-page)<=2).map(n=>
     <button type="button" key={n} aria-label={'Halaman '+n} aria-current={page===n?'page':undefined} onClick={()=>go(n)}>{n}</button>)}
    <button type="button" disabled={page===pages} aria-label="Halaman berikutnya" onClick={()=>go(page+1)}><ChevronRight size={18}/></button>
   </div>}
  </div>
 }
 return <section className="sc-updates">
  <div className="sc-portal-title"><div><p>WORKSPACE</p><h1 ref={heading} tabIndex={-1}>Info Update</h1></div></div>
  {controls('atas')}
  {visible.map(u=><article className="panel" key={u.id}>
   <div className="release-date">{u.date}{u===updates[0]&&<span>Terbaru</span>}</div>
   <h2>{u.title}</h2>
   {u.changes.map(({Icon,title,body})=><div className="sc-change" key={title}><span><Icon size={20}/></span><div><h3>{title}</h3><p>{body}</p></div></div>)}
  </article>)}
  {controls('bawah')}
 </section>
}
