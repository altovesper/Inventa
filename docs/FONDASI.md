# Inventa: fondasi produk

## 1. Posisi

**Yang kami tawarkan:** "Buka aplikasi, langsung tahu apa yang harus dikerjakan hari ini." Inventa membaca stok, kecepatan jual, kedaluwarsa, dan waktu tunggu pemasok, lalu menyusunnya menjadi daftar tugas harian dengan dampak Rupiah.

**Yang bisa dilakukan:**
1. **Hari ini:** tugas harian yang diurutkan menurut dampak Rupiah (pesan ulang, keluarkan batch yang hampir kedaluwarsa, hitung ulang produk yang selisihnya mencurigakan).
2. **Pesan ke pemasok lewat WhatsApp:** saran pesan ulang dikelompokkan per pemasok menjadi satu pesan siap kirim; saat barang datang, pesanan dicentang menjadi stok masuk atau dicocokkan dengan **foto nota**.
3. **Setiap angka bisa dijelaskan:** stok, sisa hari, dan nilai Rupiah bisa diklik sampai ke mutasi dan hitungan asalnya.

Di bagian "Cara kerjanya": buku besar yang tidak bisa diubah, prakiraan dengan pola hari dalam pekan, dan panel bukti isolasi antar-usaha dengan Postgres RLS.

## 2. Persona

| Persona | Konteks | Tujuan | Ketakutan |
|---|---|---|---|
| **Koh Hendra, 52, pemilik toko kelontong dan kafe** | Laptop di rumah malam hari, ponsel di toko | Tahu apa yang harus dibeli minggu ini, uang tidak mengendap di stok | Kehabisan barang laris, salah lihat data usaha lain |
| **Rina, 24, staf gudang kafe** | Ponsel, tangan sibuk, gudang belakang tanpa sinyal stabil | Catat barang datang dan hitung opname cepat | Salah ketik jumlah, harus mengulang dari awal |
| **apt. Sari, 33, apoteker penanggung jawab** | Laptop di apotek | Batch dan kedaluwarsa tertib, obat yang hampir kedaluwarsa keluar duluan | Obat kedaluwarsa terjual, audit tidak bisa dijawab |

## 3. Peran per permukaan

| Peran | Mobile | Web aplikasi |
|---|---|---|
| Pemilik | **Hari ini**, kirim pesanan WhatsApp | **Utama**: Hari ini, pesanan pemasok, laporan, pengguna, pengaturan, panel isolasi |
| Manajer | Persetujuan opname | **Utama**: produk, stok, opname, laporan |
| Staf gudang | **Utama**: pindai, stok masuk (termasuk foto nota dan centang pesanan), stok keluar, hitung opname luring, cetak label | Tidak |
| Pengamat | Tidak | Laporan dan ekspor |
| Pengunjung | Tidak | Landing + **demo isolasi** (jalankan uji RLS di browser) |

## 4. Alur utama

**Hari ini (web dan mobile):** pemilih usaha berwarna di kepala → ringkasan satu baris ("5 tugas, potensi rugi Rp1,2 jt minggu ini") → daftar tugas dikelompokkan: Pesan ulang, Kedaluwarsa, Periksa → tiap tugas punya satu aksi utama (Buat pesanan, Keluarkan batch, Mulai hitung) dan tautan "Kenapa?" yang membuka hitungannya → tugas selesai hilang dengan animasi singkat, bisa ditunda sampai besok.

**Pesanan pemasok (web, lalu mobile):** dari tugas Pesan ulang → draf pesanan per pemasok (jumlah bisa diubah, satuan dus atau pcs) → "Kirim lewat WhatsApp" membuka draf pesan `wa.me` berisi daftar barang → status Terkirim → saat barang datang, staf membuka pesanan di ponsel, mencentang yang diterima (atau memotret nota) → stok masuk terposting.

**Foto nota (mobile):** potret nota → baris terbaca (nama, jumlah, harga) → tiap baris dicocokkan ke produk dengan tingkat keyakinan → baris yang ragu ditandai kuning untuk dipilih manual → setujui → stok masuk. Tidak ada yang masuk tanpa disetujui.

**Dasbor (web):** nilai persediaan, uang tertahan di stok lambat, perputaran, akan kedaluwarsa. Bukan halaman depan; halaman depan adalah Hari ini.

**Telusuri angka (web):** klik angka stok mana pun → panel buku besar: setiap mutasi yang membentuk angka itu, siapa, kapan, alasan → mutasi koreksi menunjuk mutasi yang dibalik.

**Stok masuk (mobile):** pindai barcode → produk muncul (atau buat baru) → jumlah dengan satuan (dus atau pcs) → batch dan kedaluwarsa bila dilacak → simpan; antre bila luring.

**Opname (mobile + web):** manajer memulai opname di web (angka sistem dibekukan) → staf menghitung di ponsel dengan pindai dan tombol tambah besar, bisa luring → manajer meninjau selisih di web → setujui → satu mutasi koreksi terposting.

**Panel isolasi (web):** tombol "Jalankan uji" → daftar uji berjalan satu per satu (SQL yang dijalankan, sebagai tenant siapa, jumlah baris terlihat = 0) → ringkasan lulus/gagal dan waktu.

## 5. Peta layar

- **Mobile:** Hari ini, Pindai, Pesanan pemasok, Foto nota, Stok masuk, Stok keluar, Transfer, Opname (daftar hitung), Produk (cari), Label, Ganti usaha.
- **Web:** Hari ini, Pesanan pemasok, Dasbor, Produk, Stok (per gudang), Buku besar mutasi, Opname, Pemasok, Laporan, Pengguna dan peran, Pengaturan usaha, Panel isolasi.
- **Web publik:** Landing (dibuka dengan layar Hari ini sungguhan dari data contoh), Demo pesanan WhatsApp, Demo prakiraan (geser riwayat penjualan, lihat sisa hari berubah), Demo isolasi.

## 6. Bahasa

Sapaan **kamu**, nada lugas dan teliti, angka selalu dengan satuan.

| Antarmuka | Kode |
|---|---|
| Usaha | `tenant` |
| Gudang | `warehouse` |
| Produk | `product` |
| Mutasi | `movement` |
| Stok masuk / keluar | `receipt` / `issue` |
| Pindah gudang | `transfer` |
| Koreksi (membalik mutasi) | `reversal` |
| Stok opname | `stocktake` |
| Selisih | `variance` |
| Sisa hari | `days_left` |
| Pesan ulang sebelum | `reorder_by` |
| Kedaluwarsa duluan keluar (FEFO) | `fefo` |
| Hari ini (daftar tugas) | `daily_tasks` |
| Tugas: Pesan ulang, Kedaluwarsa, Periksa | `reorder`, `expiry`, `recount` |
| Pemasok | `supplier` |
| Pesanan pemasok | `purchase_order` |
| Foto nota | `inbound_document` |
| Potensi rugi | `lost_sales_estimate` |
| Uang tertahan | `tied_up_value` |

## 7. Base design

**Kepribadian:** teliti, padat, utilitarian, seperti buku besar yang rapi. Gaya SCRIPTA disaring: garis 1 px, tanpa bayangan offset, kepadatan tinggi, angka tabular di mana-mana.

| Token | Hex | Peran |
|---|---|---|
| `ink` | `#16202A` | Teks |
| `paper` | `#F1F0EA` | Latar |
| `sheet` | `#FFFFFF` | Tabel, kartu |
| `teal` | `#0F6E6E` | Aksen utama, tombol, tautan |
| `rust` | `#C4501B` | Mendesak, sisa hari < waktu tunggu |
| `amber` | `#D99A00` | Perlu perhatian, akan kedaluwarsa |
| `ok` | `#2F7D4F` | Aman |
| `line` | `#DAD7CC` | Garis tabel |
| `muted` | `#5E6670` | Teks pendukung |
| Penanda tenant | `#0F6E6E`, `#7A4FB5`, `#B5651D` | Strip 4 px di header dan favicon per usaha |

- **Huruf:** IBM Plex Sans (judul dan isi web aplikasi), Hanken Grotesk (landing), IBM Plex Mono (SKU, batch, angka buku besar).
- **Komponen khas:** bar sisa hari (panjang = hari, tanda vertikal = waktu tunggu); tabel padat dengan baris 36 px, kolom bisa diurutkan, angka rata kanan; panel samping buku besar; layar hitung mobile dengan angka besar dan tombol +/-.
- **Mobile:** tab bawah Beranda, Pindai (tombol tengah), Opname, Produk. Pemindai membuka layar penuh dengan umpan balik getar.

## 8. Teknologi yang dipamerkan

- **PGlite di browser** menjalankan skema Postgres dan kebijakan RLS yang sama dengan produksi; panel isolasi memakai uji SQL sungguhan (perlu dibuktikan di spike awal bahwa `SET ROLE` dan RLS berjalan di PGlite).
- Fungsi murni untuk saldo, FEFO, dan prakiraan, dengan uji properti.
- Pindai: react-native-vision-camera (mobile), `BarcodeDetector` dengan cadangan `@zxing/browser` (web).
- Opname luring: antre lokal, sinkron dengan penanda `captured_offline`.
- Label barcode siap cetak (SVG).

## 9. Keputusan terbuka

Tiga jenis usaha contoh (usulan: kelontong, kafe, apotek); modul penjualan sederhana atau cukup stok keluar; satu atau banyak gudang per tenant di contoh.
