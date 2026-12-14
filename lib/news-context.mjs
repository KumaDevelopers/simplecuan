// Deterministic, Indonesian context. This is educational background, not an account
// of facts the publisher did not report. Never infer the direction of prices.
export function newsContext(title,category='') {
 const text=String(title||'').toLowerCase();
 if (/\b(antam|pegadaian|galeri 24|ubs|buyback|emas batangan)\b/i.test(text)) return [
  'Berita harga emas fisik perlu dibaca berdasarkan merek, berat, tempat penjualan, dan tanggal pembaruan. Harga per gram tidak selalu sama pada setiap pecahan karena biaya produksi dan distribusi dapat berbeda. Harga jual kepada pembeli juga berbeda dari harga buyback, yaitu harga ketika emas dijual kembali.',
  'Harga emas ritel dalam rupiah tidak identik dengan XAUUSD di chart. Harga ritel dipengaruhi harga emas dunia, kurs rupiah terhadap dolar AS, serta kebijakan harga masing-masing penjual. Jika artikel tidak menyebut harga sebelumnya atau angka buyback, perubahan harga dan selisih jual-beli belum dapat disimpulkan dari angka terbaru saja.'
 ];
 if (/\b(cpi|ppi|pce|inflasi|inflation|consumer prices|producer prices)\b/i.test(text)) return [
  'Data inflasi menggambarkan perubahan tingkat harga, bukan tingkat harga itu sendiri. Angka bulanan dan tahunan memiliki dasar pembanding berbeda; data inti juga dapat mengecualikan komponen tertentu. Untuk memahami kejutan ekonomi, bandingkan periode dan jenis indeks yang sama.',
  'Pasar mata uang dan emas sering memperhatikan perbedaan antara angka aktual, perkiraan konsensus, dan rilis sebelumnya karena data ini dapat memengaruhi ekspektasi kebijakan moneter. Reaksi harga tidak otomatis mengikuti satu angka dan juga bergantung pada informasi lain serta posisi pelaku pasar.'
 ];
 if (/\b(nfp|payrolls?|employment|pengangguran|unemployment|tenaga kerja|jobless)\b/i.test(text)) return [
  'Laporan ketenagakerjaan dapat memuat perubahan jumlah pekerjaan, tingkat pengangguran, dan pertumbuhan upah. Masing-masing mengukur aspek berbeda dari kondisi tenaga kerja; angka sebelumnya juga dapat direvisi.',
  'Kejutan terhadap perkiraan pasar dapat mengubah ekspektasi suku bunga dan nilai dolar. Bandingkan rilis aktual dengan konsensus serta revisi sebelumnya; satu indikator tidak menentukan reaksi emas atau forex secara pasti.'
 ];
 if (/\b(fomc|fed|ecb|suku bunga|interest rates?|bank sentral|central bank|moneter|monetary)\b/i.test(text)) return [
  'Keputusan bank sentral perlu dibedakan dari arahan kebijakan berikutnya. Perubahan suku bunga, pernyataan pejabat, proyeksi ekonomi dan kondisi inflasi dapat membawa pesan berbeda bagi pasar.',
  'Mata uang dan emas dapat bereaksi terhadap perubahan ekspektasi kebijakan, terutama jika keputusan atau pernyataan berbeda dari perkiraan. Perhatikan jadwal rilis, angka sebelumnya dan konteks pernyataan, bukan hanya judul berita.'
 ];
 if(category==='Emas'||/\b(emas|gold|xauusd|bullion)\b/i.test(text)) return [
  'Harga emas internasional umumnya dikutip dalam dolar AS per troy ounce, sedangkan harga emas fisik lokal dapat memakai rupiah per gram. Perbandingan harga harus memakai satuan, waktu, dan jenis produk yang sama.',
  'Nilai dolar AS, imbal hasil obligasi, ekspektasi suku bunga, dan permintaan aset aman dapat memengaruhi emas. Namun, hubungan tersebut tidak selalu searah. Periksa apakah artikel membahas harga aktual, perubahan harga, atau sekadar perkiraan analis.'
 ];
 if(category==='Kripto'||/\b(bitcoin|btc|crypto|kripto|ethereum|xrp|solana)\b/i.test(text)) return [
  'Berita kripto dapat membahas harga spot, transaksi derivatif, arus dana, regulasi, atau perkembangan jaringan. Harga pada bursa dan waktu yang berbeda tidak selalu sama. Angka target dari analis juga bukan harga yang telah tercapai.',
  'Untuk memahami konteksnya, bedakan perubahan harga dalam periode tertentu dari peristiwa yang dilaporkan. Volume, likuiditas, dan kondisi pasar dapat memengaruhi respons harga; artikel tunggal tidak menetapkan arah harga berikutnya.'
 ];
 if(category==='Forex'||/\b(forex|rupiah|dolar|dollar|usd|kurs|yen)\b/i.test(text)) return [
  'Nilai tukar selalu membandingkan dua mata uang. Cara membaca penguatan atau pelemahan bergantung pada urutan pasangan mata uang dan jenis kurs yang dikutip, misalnya kurs pasar spot atau kurs referensi bank sentral.',
  'Data ekonomi, perbedaan suku bunga, arus modal, dan sentimen global dapat mengubah nilai tukar. Pastikan waktu dan periode pembanding sesuai sebelum menafsirkan perubahan yang disebutkan penerbit.'
 ];
 return [
  'Berita ekonomi perlu dibaca dengan memperhatikan periode data, wilayah, sumber angka, dan apakah informasi tersebut berupa hasil resmi, proyeksi, atau pendapat analis.',
  'Jika tersedia, bandingkan angka aktual dengan periode sebelumnya dan konsensus. Judul atau potongan deskripsi saja belum cukup untuk memastikan penyebab pergerakan pasar maupun dampaknya.'
 ];
}

// Extract explicit weight / rupiah pairs from price-list rows. Never invent a
// price, calculate a change, or associate a weight with multiple currency values.
export function articlePriceFacts(paragraphs){
 const facts=new Set();
 for(const raw of paragraphs||[]){
  const text=String(raw).replace(/\s+/g,' ').trim();
  if(text.length>220||/^(?:baca juga|simak juga|related)/i.test(text))continue;
  const weights=[...text.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(?:gram|gr)\b/gi)];
  const prices=[...text.matchAll(/\bRp\s*(\d[\d.,]*)/gi)];
  if(weights.length!==1||prices.length!==1||prices[0].index<weights[0].index)continue;
  const between=text.slice(weights[0].index+weights[0][0].length,prices[0].index);
  if(between.length>75||/[.!?]/.test(between)||/\b(?:dari|sebelumnya|naik|turun|selisih|kenaikan|penurunan|diskon|buyback)\b/i.test(text))continue;
  if(/\bper\s*$/i.test(text.slice(0,weights[0].index)))continue;
  if(/\bper\s*(?:gram|gr)\b/i.test(text.slice(prices[0].index+prices[0][0].length)))continue;
  const brand=text.match(/\b(?:Antam|UBS|Galeri 24)\b/i)?.[0];
  facts.add(`${brand?brand+' · ':''}${weights[0][1]} gram: Rp${prices[0][1].replace(/[.,]+$/,'')}`);
  if(facts.size>=8)break;
 }
 return [...facts];
}

// Short, attributed evidence snippets, not a copy of the article or invented facts.
// At most 24 words total; at most one excerpt per paragraph, prioritizing amounts.
export function articleHighlights(paragraphs,preview='') {
 const seen=new Set(),out=[];
 const base=String(preview).toLowerCase().replace(/\s+/g,'');
 for (const raw of paragraphs||[]) {
  const text=String(raw).replace(/\s+/g,' ').trim();
  if(!text||/^(?:baca juga|read also|advertisement|iklan|related|simak juga|sumber:)/i.test(text))continue;
  const words=text.split(' '),candidates=[];
  for(let i=0;i<words.length;i++){
   const vicinity=words.slice(Math.max(0,i-2),i+3).join(' ');
   const w=words[i].replace(/[;:!?)]$/,'');
   const monetary=/(?:^(?:rp|us\$|\$|usd|idr|eur)\d|^(?:rp|us\$|\$|usd|idr|eur)$)/i.test(w);
   const numeric=/^\d[\d.,]*(?:%|bps)?$/i.test(w);
   if(!monetary&&!numeric)continue;
   if(!monetary&&!/(?:\b(?:rp|usd|idr|eur|gram|persen|percent|bps|poin|basis|million|billion|juta|miliar|triliun|ounce|ons)\b|us\$|\$|\d%)/i.test(vicinity))continue;
   const amount=(monetary&&/^(?:rp|us\$|\$|usd|idr|eur)$/i.test(w)?w+(words[i+1]||''):w).toLowerCase().replace(/[.,;:)]+$/,'');
   if(amount.length<2||base.includes(amount.replace(/\s+/g,''))||seen.has(amount))continue;
   const start=Math.max(0,i-4),end=Math.min(words.length,start+8);
   const snippet=words.slice(start,end).join(' ').replace(/[,;:]+$/,'');
   if(snippet.length<15||base.includes(snippet.toLowerCase().replace(/\s+/g,'')))continue;
   candidates.push({snippet,amount,score:monetary?3:w.includes('%')?2:1});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const best=candidates.find(c=>!out.some(x=>{const a=x.toLowerCase().split(' '),b=c.snippet.toLowerCase().split(' ');return a.filter(w=>b.includes(w)).length>=Math.min(a.length,b.length)-2;}));
  if(best){out.push(best.snippet);seen.add(best.amount);}
  if(out.length===3)break;
 }
 return out;
}
