# Inventa: riset pasar dan perbandingan fitur

Dicari 15 dan 20 Des 2026 lewat pencarian web. Melengkapi `VALIDASI.md`.

**Batasan jujur:** sumber kebanyakan halaman vendor dan situs perbandingan (bias). Majoo tidak muncul di hasil. Rincian prakiraan stok di Sortly dan inFlow tidak ditemukan. Belum ada aplikasi yang dicoba langsung.

## Ringkasan untuk portofolio

**Kalimat kartu portofolio:** Inventa adalah aplikasi stok yang memberi tahu pemilik usaha kecil apa yang harus dikerjakan hari ini (pesan apa ke pemasok mana, batch mana yang harus keluar duluan, produk mana yang perlu dihitung ulang), lengkap dengan dampaknya dalam Rupiah, lalu menyiapkan pesanannya langsung ke WhatsApp pemasok.

### Masalah yang dihadapi
1. **Stok dicatat manual dan tidak cocok dengan barang di rak.** Studi kasus UMKM menemukan selisih antara stok fisik dan catatan masih sering terjadi, dan pencatatan manual rentan salah dan hilang ([Kampus Akademik](https://ejurnal.kampusakademik.co.id/index.php/jiem/article/download/13260/10932/44506), [ITSM](https://jurnal.itsm.ac.id/index.php/jakuma/article/download/1886/1355/), [Unpam](https://openjournal.unpam.ac.id/index.php/ESIT/article/view/56230)).
2. **Peringatan "stok di bawah minimum" datang terlambat.** Angka minimum tidak memperhitungkan kecepatan jual dan waktu tunggu pemasok. Prakiraan permintaan di produk pembanding sering berbayar atau add-on (Zoho berbayar, Cin7 add-on, Square tidak ada).
3. **Angka stok tidak bisa dijelaskan.** Saat stok diedit langsung, tidak ada yang tahu kenapa angkanya berubah, siapa yang mengubah, dan kapan.
4. **Barang kedaluwarsa** (kafe, apotek) terjual atau terbuang karena batch tidak dilacak.
5. **Pemilik beberapa usaha** takut data satu usaha tercampur dengan usaha lain.
6. **Aplikasi stok hanya menampilkan angka.** Pemilik masih harus menyimpulkan sendiri apa yang harus dibeli, lalu mengetik pesanan ke pemasok lewat WhatsApp satu per satu, lalu mengetik ulang isi nota saat barang datang.

Catatan jujur: tidak ditemukan survei nasional yang memberi persentase UMKM yang masih mencatat stok manual. Jangan menulis angka persentase di portofolio.

### Solusi kami
| Masalah | Solusi Inventa |
|---|---|
| Hanya angka, tanpa arahan | **Layar "Hari ini"**: tugas harian yang diurutkan menurut dampak Rupiah |
| Pesan ke pemasok manual | **Pesanan ke WhatsApp pemasok** dari saran pesan ulang, lalu dicentang saat barang datang |
| Ketik ulang nota | **Foto nota jadi stok masuk** dengan langkah tinjau |
| Stok tidak cocok | Stok opname di ponsel (bisa luring), selisih otomatis, koreksi lewat persetujuan |
| Peringatan terlambat | **Sisa hari** per produk dari kecepatan jual (pola akhir pekan), tanggal pesan ulang, saran jumlah |
| Angka tidak bisa dijelaskan | **Buku besar mutasi tak bisa diubah**; klik angka stok mana pun untuk melihat asal-usulnya |
| Kedaluwarsa | Batch dan tanggal kedaluwarsa, stok keluar otomatis FEFO, daftar akan kedaluwarsa |
| Data usaha tercampur | **Isolasi tenant dengan Postgres RLS** dan panel yang menjalankan uji isolasi di depan pengguna |

### Teknologi yang digunakan
- **Web:** Next.js 16, React 19.2, TypeScript, Tailwind CSS 4.
- **Mobile:** Expo SDK 58 (React Native New Architecture), Expo Router, react-native-vision-camera untuk pindai barcode.
- **Data:** Postgres dengan Row-Level Security, skema Drizzle ORM; di demo berjalan di browser lewat **PGlite** (Postgres di WebAssembly).
- **Logika:** saldo dari mutasi, FEFO, dan prakiraan sebagai fungsi murni, diuji dengan Vitest dan fast-check.
- **Pindai web:** BarcodeDetector dengan cadangan @zxing/browser.
- **Foto nota:** model vision lewat API (di balik bendera fitur) dengan keluaran terstruktur yang divalidasi zod; demo memakai nota contoh.
- **WhatsApp:** tautan `wa.me` dengan pesan terisi, tanpa API berbayar.
- **Uji dan showcase:** Playwright (web), Maestro (mobile).

## Pembeda (diperbarui 20 Des 2026)

### Kenapa pembeda lama belum cukup
Riset lanjutan menemukan bahwa **prakiraan stok habis sudah ada** di ekosistem Shopify (Forthcast, StockTrim, Sellcast, dan Cogsy yang kini dihentikan), walau sebagai aplikasi tambahan berbayar dan untuk toko daring ([Shopify App Store: Forthcast](https://apps.shopify.com/forthcast), [Sellcast](https://apps.shopify.com/sellcast), [ulasan Lilach Bullock](https://www.lilachbullock.com/best-shopify-inventory-forecasting-apps/)). Buku besar mutasi dan isolasi tenant adalah kualitas rekayasa, bukan alasan orang memilih aplikasi. Jadi "sisa hari" saja tidak membuat Inventa terasa berbeda.

### Posisi baru: dari "berapa stoknya?" ke "apa yang harus saya lakukan hari ini?"
Aplikasi stok yang ditemukan (Jurnal, Moka, Odoo, Sortly, Square, Shopify) pada dasarnya **tabel angka**: pengguna harus membaca, menyimpulkan, lalu bertindak di tempat lain. Inventa membalik urutannya.

| # | Pembeda | Apa yang dilihat pengguna | Dasar riset |
|---|---|---|---|
| 1 | **Layar "Hari ini"** | Daftar tugas yang dibuat otomatis tiap pagi, diurutkan menurut dampak Rupiah: "Pesan 6 dus Indomie ke CV Sumber Pangan sebelum Kamis (perkiraan rugi Rp420.000 jika habis)", "Keluarkan batch susu B-221 dulu, kedaluwarsa 3 hari lagi", "Hitung ulang Gula 1 kg, selisih opname 3 kali berturut-turut" | Pembanding menampilkan dasbor angka dan peringatan stok rendah; tidak ditemukan yang menyusun tugas harian dengan dampak Rupiah |
| 2 | **Pesan ke pemasok lewat WhatsApp** | Saran pesan ulang dikelompokkan per pemasok, jadi satu pesan WhatsApp siap kirim (tautan `wa.me` berisi daftar barang); saat barang datang, pesanan tinggal dicentang menjadi stok masuk | UMKM masih berkoordinasi stok lewat WhatsApp secara manual; produk yang ditemukan memakai WhatsApp hanya untuk notifikasi, tidak untuk mengirim pesanan ([UPJ](https://eprints.upj.ac.id/id/eprint/13952/11/BAB%20IV.pdf), [Unpas](https://repository.unpas.ac.id/85370/1/Fawwas_Nawwaf_Sabil_223040114_Informatika.pdf)) |
| 3 | **Foto nota jadi stok masuk** | Foto nota pemasok, baris barang terbaca otomatis dan dicocokkan ke produk, pengguna memeriksa lalu menyetujui | Pola ini ada di aplikasi Shopify berbayar (Tidy Receive, SnapPO, sekitar $10 sampai $40 per bulan) dan selalu dengan langkah tinjau ([Tidy Receive](https://apps.shopify.com/tidy-receive), [SnapPO](https://apps.shopify.com/snappo)); tidak ditemukan di aplikasi stok UMKM Indonesia |
| 4 | **Rupiah, bukan hanya unit** | Setiap peringatan menyebut uang: uang tertahan di stok lambat, perkiraan penjualan hilang bila habis, nilai barang yang akan kedaluwarsa | Pembanding menampilkan nilai persediaan total, tidak per tindakan |
| 5 | **Setiap angka bisa dijelaskan** | Klik angka stok mana pun untuk melihat mutasi asalnya; klik tugas untuk melihat hitungannya | Tetap dipertahankan dari rencana lama sebagai fondasi kepercayaan |

Buku besar tak bisa diubah dan panel bukti isolasi tenant tetap dibuat, tetapi dipamerkan di bagian **"Cara kerjanya"** untuk pembaca teknis, bukan sebagai alasan utama memakai Inventa.

### Batasan jujur
- "Tidak ditemukan" berarti tidak muncul di pencarian, bukan bukti tidak ada.
- Di mock, WhatsApp hanya membuka draf pesan lewat `wa.me` (tanpa API dan tanpa kirim otomatis). Foto nota memakai contoh nota yang sudah disiapkan; pembacaan nota sungguhan memakai model vision lewat API di balik bendera fitur, mati secara bawaan.
- Angka Rupiah dihitung dari data contoh, bukan klaim penghematan.

## Acuan desain (dicek 20 Des 2026)

Galeri Mobbin untuk layar inventaris web ([Mobbin](https://mobbin.com/explore/web/screens/inventory-ui)) menunjukkan pola yang sama di Square, Shopify, Wix, dan Fresha:

| Pola standar (wajib dipenuhi) | Dipakai di Inventa |
|---|---|
| Navigasi samping, kepala dengan pencarian | Ya, ditambah pemilih usaha berwarna dan palet perintah (`Ctrl+K`) |
| Tabel indeks padat: foto kecil, nama, SKU, kolom angka rata kanan | Ya, baris 40 px, angka tabular |
| Pil status (Habis merah, Tersedia hijau) | Ya, ditambah bar sisa hari |
| Kolom stok terpisah (Shopify: tidak tersedia, terikat, tersedia, di tangan) | Disederhanakan: tersedia, akan kedaluwarsa, dalam pesanan |
| Filter dan aksi massal di atas tabel | Ya |

Yang **tidak** ditiru: dasbor penuh kartu grafik di halaman depan. Halaman depan Inventa adalah layar "Hari ini". Acuan kepadatan dan kerapian: Linear (daftar padat, papan ketik dulu) dan Stripe (tipografi angka, tabel). Acuan mobile: Sortly (pindai dulu, tombol besar, luring).

## 1. Pembanding

| Produk | Pasar | Yang terverifikasi | Sumber |
|---|---|---|---|
| Mekari Jurnal | Indonesia | Pelacakan batch, nomor seri, kedaluwarsa; multi-lokasi gudang dan cabang; integrasi POS Moka dan Olsera | [Jurnal inventory](https://www.jurnal.id/id/sistem-software-inventory-barang/) |
| Moka | Indonesia | Stok real-time, PO, notifikasi stok menipis | [Bisnis.com](https://finansial.bisnis.com/read/20251113/563/1928579/cara-optimalkan-manajemen-stok-dagang-menggunakan-aplikasi-moka) |
| Olsera | Indonesia | POS dengan inventaris beberapa toko, retail dan F&B | [HashMicro](https://www.hashmicro.com/id/blog/aplikasi-persediaan-barang) |
| Kledo | Indonesia | Skripsi IPB: belum cukup mudah dan akurat untuk UMKM kopi | [IPB](https://repository.ipb.ac.id/handle/123456789/154092) |
| Odoo Inventory | Global | FIFO, LIFO, **FEFO** (butuh lot dan kedaluwarsa) | [Odoo FEFO](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/shipping_receiving/removal_strategies/fefo.html) |
| Zoho Inventory, Cin7 | Global | Batch dan kedaluwarsa; prakiraan berbayar (Zoho) atau add-on (Cin7) | [SelectHub](https://www.selecthub.com/inventory-management-software/zoho-inventory-vs-cin7/) |
| **Sortly** | Global | Pindai barcode dan QR dari ponsel, buat label sendiri, **luring lalu sinkron**, peringatan stok rendah dan kedaluwarsa; mulai sekitar $24/bln | [Sortly vs inFlow](https://www.sortly.com/sortly-vs-inflow/), [Capterra](https://www.capterra.com/compare/78431-169199/inFlow-Inventory-vs-Sortly-Pro) |
| inFlow | Global | Aplikasi mobile untuk gudang tersambung, manajemen pesan ulang | [inFlow vs Sortly](https://www.inflowinventory.com/inflow-vs/sortly) |

## 2. Matriks fitur

| Fitur | Inventa | Jurnal | Moka | Odoo | Sortly | Keputusan |
|---|---|---|---|---|---|---|
| Batch dan kedaluwarsa | Ada | Ada | Tidak ditemukan | Ada | Peringatan kedaluwarsa | Setara |
| FEFO otomatis | Ada | ? | ? | Ada | ? | Setara, bukan pembeda |
| Multi-gudang dan transfer | Ada (sederhana) | Ada | ? | Ada | ? | Setara |
| Stok menipis | Ada | Ada | Ada | Ada | Ada | Standar |
| **"Stok tinggal berapa hari" bawaan** | **Ada**, dengan pola akhir pekan | Tidak ditemukan | Tidak | Aturan stok ulang | Tidak ditemukan | **Pembeda utama** |
| **Buku besar mutasi tak bisa diubah** | **Ada**, bisa ditelusuri per angka | ? | ? | Pergerakan stok tercatat | ? | **Pembeda** (transparansi) |
| **Panel bukti isolasi tenant** | **Ada**, uji dijalankan langsung | Tidak | Tidak | Tidak | Tidak | **Pembeda** (rekayasa) |
| Pindai barcode di ponsel | Ada | ? | ? | Ada | Ada | **Tiru pola Sortly** |
| Hitung stok luring | **Ditambah** (opname di mobile) | ? | ? | ? | Ada | **Tiru** |
| Cetak label barcode | **Ditambah** | ? | ? | Ada | Ada | **Tiru** |
| POS dan penjualan | Tidak (stok keluar saja) | Integrasi | Ya | Ya | Tidak | Tidak dibuat |
| Akuntansi, PO lengkap | Tidak | Ya | PO | Ya | Tidak | Tidak dibuat |

## 3. Kesimpulan untuk desain

1. Fitur gudang standar (batch, FEFO, multi-gudang, barcode) harus ada dan rapi, tetapi tidak dijual sebagai keunggulan.
2. **Jual tiga hal:** prakiraan hari tersisa, buku besar yang bisa ditelusuri, dan bukti isolasi tenant.
3. **Mobile meniru kekuatan Sortly:** pindai, hitung luring, label. Ini yang membuat aplikasi mobile Inventa punya alasan ada.
4. Jangan bersaing dengan ERP dan POS.

## 4. Yang belum dicek

Majoo dan produk UMKM lokal lain; cara Odoo menghitung aturan stok ulang; model tenancy produk pembanding.
