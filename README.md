<div align="center">

<img src="docs/brand/inventa-app-icon.png" alt="Logo Inventa" width="88" />

# Inventa

**Buka aplikasi, langsung tahu apa yang harus dikerjakan hari ini.**

Aplikasi stok web dan mobile untuk toko, kafe, dan apotek kecil.<br />
Proyek [SCRIPTA Team](https://scripta.web.id). Coba langsung di **[inventa.scripta.web.id](https://inventa.scripta.web.id)**.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Postgres](https://img.shields.io/badge/Postgres-RLS-336791?logo=postgresql&logoColor=white)
![Lisensi](https://img.shields.io/badge/lisensi-MIT-0e6b61)

</div>

![Inventa di web dan di ponsel](docs/readme/hero.jpg)

| | |
|---|---|
| **Masalah** | Pemilik usaha kecil punya angka stok, tapi masih harus menebak sendiri apa yang perlu dibeli, ditarik, atau dihitung ulang. |
| **Untuk siapa** | Pemilik dan manajer toko kelontong, kafe, dan apotek kecil, plus staf gudang mereka. |
| **Yang kami bawakan** | Daftar kerja harian yang diurutkan dari kerugian Rupiah terbesar, dengan alasan angkanya. |
| **Teknologi** | Next.js 16, Expo SDK 58, Postgres dengan Row-Level Security, PGlite, Drizzle, Vitest. |

## Masalah yang dihadapi

1. **Aplikasi stok hanya menampilkan angka.** Pemilik masih harus menyimpulkan sendiri barang apa yang dibeli, lalu mengetik pesanan ke pemasok satu per satu lewat WhatsApp.
2. **Peringatan "stok di bawah minimum" datang terlambat.** Angka minimum tidak memperhitungkan kecepatan jual dan lama pemasok mengirim.
3. **Barang kedaluwarsa** di kafe dan apotek terjual atau terbuang karena batch tidak dilacak.
4. **Angka stok tidak bisa dijelaskan.** Saat stok diedit langsung, tidak ada yang tahu kenapa angkanya berubah, siapa yang mengubah, dan kapan.
5. **Catatan dan rak tidak cocok.** Selisih baru ketahuan saat barang dicari dan ternyata tidak ada.
6. **Pemilik beberapa usaha** takut data satu usaha tercampur dengan usaha lain.

## Untuk siapa

| Persona | Konteks | Memakai |
|---|---|---|
| **Pemilik** | Membuka laptop pagi hari, ingin tahu apa yang mendesak dalam lima menit | Web |
| **Manajer** | Mengurus pesanan pemasok dan memeriksa stok beberapa kali sehari | Web |
| **Staf gudang** | Berdiri di depan rak atau pintu belakang, satu tangan memegang barang | Mobile |

## Yang kami bawakan

| Masalah | Jawaban di Inventa |
|---|---|
| Hanya angka, tanpa arahan | Layar **Hari ini**: tugas pesan ulang, tarik batch, dan hitung ulang, diurutkan dari Rupiah yang dipertaruhkan |
| Peringatan terlambat | **Sisa hari** per produk dari rata-rata jual 28 hari (akhir pekan lebih berat), waktu tunggu pemasok, dan cadangan |
| Pesan pemasok manual | Satu klik menyusun **draf WhatsApp** untuk semua barang dari satu pemasok, dibulatkan ke satuan beli |
| Kedaluwarsa | Batch dan tanggal kedaluwarsa, barang keluar mengikuti **FEFO**, tugas tarik muncul sebelum terlambat |
| Angka tidak bisa dijelaskan | **Buku besar mutasi tambah-saja**: saldo dihitung dari mutasi, koreksi adalah mutasi baru |
| Rak tidak cocok | **Opname hitung buta** di ponsel, tetap jalan tanpa sinyal; selisih berulang memicu tugas hitung ulang |
| Data usaha tercampur | **Row-Level Security** di Postgres, dibuktikan dengan 65 uji isolasi yang dijalankan saat build |

## Dua aplikasi, satu buku stok

Web dipakai untuk memutuskan, ponsel untuk mencatat. Keduanya memakai istilah, status, warna, dan logika yang sama dari `packages/domain`.

### Web: pemilik dan manajer

<table>
  <tr>
    <td width="50%"><img src="docs/readme/web-landing.jpg" alt="Landing Inventa" /></td>
    <td width="50%"><img src="docs/readme/web-produk.jpg" alt="Daftar produk dengan sisa hari" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Landing dengan cerita produk dan demo prakiraan</sub></td>
    <td align="center"><sub>Produk diurutkan dari yang paling cepat habis</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/web-kafe.jpg" alt="Hari ini di Kafe Teduh" /></td>
    <td width="50%"><img src="docs/readme/web-panduan.jpg" alt="Panduan di dalam aplikasi" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Hari ini di Kafe Teduh, dengan alasan tiap angka</sub></td>
    <td align="center"><sub>Panduan: untuk apa, siapa memakai apa, alur satu hari</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/web-apotek.jpg" alt="Hari ini di Apotek Sehat Sentosa" /></td>
    <td width="50%"><img src="docs/readme/web-pesanan.jpg" alt="Nota pesanan dengan draf WhatsApp" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Apotek Sehat Sentosa: rak obat dengan tanda golongan obat</sub></td>
    <td align="center"><sub>Nota pesanan ke pemasok dengan pratinjau WhatsApp</sub></td>
  </tr>
</table>

### Rak yang bicara

Setiap layar web dibuka dengan rak usaha itu sendiri, digambar dari data contoh: isi kardus sebanding dengan sisa hari stok, slot kosong bergaris berarti barang habis, cap merah menandai batch yang mendekati kedaluwarsa, dan catatan tempel bernomor menunjukkan urutan tugas. Lampu kerja bergeser ke barang yang sedang dipilih. Gambarnya garis tegas dan bayangan keras tanpa blur, dan diam sepenuhnya bila `prefers-reduced-motion` aktif. Alasan tiap keputusan ada di [docs/brand/](docs/brand/README.md).

### Web di browser ponsel

Aplikasi web juga dipakai penuh dari ponsel: menu pindah ke tab bawah, panel tugas dan nota pesanan muncul sebagai lembar dari bawah, tabel produk menjadi kartu, rak bisa digeser dan langsung menyorot barang terpilih, dan setiap tombol berukuran sentuh minimal 44 px.

<table>
  <tr>
    <td width="25%"><img src="docs/readme/phone-landing.jpg" alt="Landing di ponsel" /></td>
    <td width="25%"><img src="docs/readme/phone-hari-ini.jpg" alt="Hari ini di browser ponsel" /></td>
    <td width="25%"><img src="docs/readme/phone-tugas.jpg" alt="Panel tugas sebagai lembar bawah" /></td>
    <td width="25%"><img src="docs/readme/phone-produk.jpg" alt="Produk sebagai kartu" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Landing</sub></td>
    <td align="center"><sub>Hari ini dengan tab bawah</sub></td>
    <td align="center"><sub>Panel tugas dari bawah</sub></td>
    <td align="center"><sub>Produk sebagai kartu</sub></td>
  </tr>
</table>

### Mobile: staf gudang

<table>
  <tr>
    <td width="25%"><img src="docs/readme/mobile-hari-ini.png" alt="Hari ini di ponsel" /></td>
    <td width="25%"><img src="docs/readme/mobile-terima-barang.png" alt="Terima barang" /></td>
    <td width="25%"><img src="docs/readme/mobile-opname.png" alt="Opname" /></td>
    <td width="25%"><img src="docs/readme/mobile-akun.png" alt="Ganti usaha" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Hari ini</sub></td>
    <td align="center"><sub>Terima barang</sub></td>
    <td align="center"><sub>Opname hitung buta</sub></td>
    <td align="center"><sub>Ganti usaha</sub></td>
  </tr>
</table>

Web menyimpan data di Postgres yang berjalan langsung di browser (PGlite, disimpan di IndexedDB), sedangkan aplikasi mobile menyimpan datanya di perangkat. Keduanya memakai skema dan logika yang sama, dan dirancang untuk menulis ke satu Postgres dengan Row-Level Security.

## Fitur

**Web**
- Hari ini: rak usaha yang menandai barang bertugas, daftar kerja lima baris per halaman, panel tugas dengan langkah perhitungan, tunda sampai besok, dan batalkan dalam beberapa detik.
- Pesanan ke pemasok: draf WhatsApp, tanggal datang dari waktu tunggu, tercatat sebagai dalam pesanan.
- Produk: stok, sisa hari, tanggal pesan, pemasok, dan nilai stok; kartu stok per produk dari mutasi, dengan riwayat yang dipaginasi.
- Panduan di dalam aplikasi, pintasan papan ketik (`J` `K`, `Enter`, `T`, `/`, `G H`, `G P`, `G U`).
- Ganti usaha dan pengguna; tiap orang hanya melihat usaha tempat ia terdaftar.
- Rapi dari 390 px sampai 1920 px: tab bawah, lembar bawah, dan kartu produk di ponsel; tabel dan panel berdampingan di desktop.

**Mobile**
- Hari ini yang sama dengan web, barang datang, dan statistik stok.
- Terima barang dari pesanan pemasok, mutasi masuk dan keluar dengan alasan.
- Opname hitung buta dengan pemindai barcode; catatan tetap tersimpan tanpa sinyal dan terkirim saat tersambung.

**Tahap berikutnya:** tambah dan ubah produk atau pemasok, impor dari kasir, cetak label, dan sinkron langsung antara web dan mobile.

## Teknologi

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Monorepo | pnpm workspaces, Turborepo | Web, mobile, dan logika bersama dalam satu repo |
| Web | Next.js 16, React 19, Tailwind CSS 4, motion | Desktop-first, padat informasi |
| Mobile | Expo SDK 58, Expo Router, Uniwind, React Native Reusables | Satu kode untuk Android dan iOS, token desain yang sama dengan web |
| Data | Postgres, Drizzle ORM, Row-Level Security | Isolasi per usaha dijaga basis data, bukan hanya kode aplikasi |
| Data di browser | PGlite (Postgres di WebAssembly) | Skema produksi berjalan di browser, tanpa server |
| Logika | `packages/domain`: zod, fungsi murni | Prakiraan, FEFO, buku besar, dan tugas dipakai web dan mobile |
| Uji | Vitest, fast-check, uji isolasi basis data | Klaim kualitas bisa diperiksa |
| Ikon | Lucide; logo usaha dari Phosphor (MIT) | Satu set ikon di kedua permukaan |

## Menjalankan

Butuh Node 24 dan pnpm 11.

```bash
pnpm install
pnpm test
pnpm typecheck

pnpm --filter @inventa/web dev        # http://localhost:3100
pnpm --filter @inventa/mobile dev     # Expo Go
pnpm --filter @inventa/mobile web     # http://localhost:8081
```

## Struktur

```
apps/web          Next.js 16: landing dan aplikasi web
apps/mobile       Expo SDK 58: aplikasi staf gudang
packages/domain   format, prakiraan, buku besar, tugas harian (+ uji Vitest)
packages/db       skema Drizzle, migrasi dan RLS, seed, tampilan memori, logo usaha
docs/             riset, ERD, fondasi, validasi, brand, showcase
```

| Dokumen | Isi |
|---|---|
| [docs/RISET_PASAR.md](docs/RISET_PASAR.md) | Masalah, pembanding lokal dan global, matriks fitur |
| [docs/ERD.md](docs/ERD.md) | Model data dan aturan integritas |
| [docs/FONDASI.md](docs/FONDASI.md) | Persona, alur, bahasa, dan base design |
| [docs/VALIDASI.md](docs/VALIDASI.md) | Validasi awal terhadap produk sejenis |
| [docs/brand/](docs/brand/README.md) | Logo, ikon aplikasi, warna, sumber logo usaha |
| [docs/showcase/](docs/showcase/README.md) | Tangkapan layar asli web dan mobile |

## Dibuat oleh

<a href="https://scripta.web.id"><img src="apps/web/public/scripta-logo.png" alt="SCRIPTA Team" width="44" align="left" /></a>

Inventa adalah proyek **SCRIPTA Team**: riset, model data, desain, sampai aplikasi web dan mobile. Punya usaha atau ide aplikasi yang mirip?<br />
[scripta.web.id](https://scripta.web.id) · works.scripta@gmail.com

## Lisensi

[MIT](LICENSE). Logo usaha memakai ikon [Phosphor](https://phosphoricons.com) (MIT).
