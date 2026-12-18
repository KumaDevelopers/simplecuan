import {ArrowRight,Gift} from 'lucide-react';
export default function FreeAccessPromo(){
 return <section id="kode-unik" className="panel orlena claim-box free-promo">
  <a href="/paket/gratis" aria-label="Selamat! Kamu Berhak Mendapatkan Akses 1 Minggu Secara Gratis">
   <span className="free-promo-icon"><Gift size={28}/></span>
   <div><h2>Selamat!</h2><strong>Kamu Berhak Mendapatkan Akses 1 Minggu Secara Gratis</strong><p>Ajak teman melalui OrlenaBot untuk mendapatkan kode unik.</p></div>
   <span className="solid">Dapatkan akses <ArrowRight size={18}/></span>
  </a>
 </section>;
}
