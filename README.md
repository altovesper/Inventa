# Inventa

Buka aplikasi, langsung tahu apa yang harus dikerjakan hari ini.

Inventa adalah aplikasi stok untuk toko, kafe, dan apotek kecil. Ia tidak hanya menampilkan angka stok, tetapi membacanya: barang mana yang harus dipesan, batch mana yang harus ditarik sebelum kedaluwarsa, dan rak mana yang perlu dihitung ulang, diurutkan dari kerugian Rupiah terbesar.

> Proyek contoh oleh [SCRIPTA Team](https://scripta.web.id). Semua usaha, orang, produk, dan angka adalah fiktif.

![Hari ini di aplikasi web](docs/showcase/web-hari-ini.png)

## Dua aplikasi, satu buku stok

| Aplikasi | Untuk siapa | Isi |
|---|---|---|
| Web (`apps/web`) | Pemilik dan manajer, di laptop | Landing, Hari ini, Produk dan kartu stok, pesanan ke pemasok lewat draf WhatsApp, Panduan |
| Mobile (`apps/mobile`) | Staf gudang, di ponsel | Hari ini, terima barang, mutasi masuk dan keluar, opname dengan pemindai, tetap jalan tanpa sinyal |

Keduanya memakai istilah, status, warna, dan logika yang sama dari `packages/domain`. Di demo ini tiap perangkat memegang salinan data contoh sendiri: web memakai Postgres di browser (PGlite, disimpan di IndexedDB), mobile memakai data dalam memori dari seed yang sama. Di produk sungguhan keduanya menulis ke satu Postgres dengan Row-Level Security.

## Status

Demo lengkap untuk alur unggulan. Sengaja belum ada: tambah dan ubah produk atau pemasok, impor dari kasir, cetak label, dan sinkron langsung antara web dan mobile. Daftarnya juga tertulis di halaman Panduan di aplikasi.

## Menjalankan

Butuh Node 24 dan pnpm 11.

```
pnpm install
pnpm test
pnpm typecheck
```

Web di `http://localhost:3100`:

```
pnpm --filter @inventa/web dev
```

Mobile lewat Expo Go, atau versi web di `http://localhost:8081`:

```
pnpm --filter @inventa/mobile dev
pnpm --filter @inventa/mobile web
```

## Struktur

```
apps/web          Next.js 16: landing dan aplikasi web
apps/mobile       Expo SDK 58: aplikasi staf gudang
packages/domain   format, prakiraan, buku besar, tugas harian (+ uji Vitest)
packages/db       skema Drizzle, migrasi dan RLS, seed, tampilan memori, logo usaha contoh
docs/             riset, ERD, fondasi, validasi, brand, showcase
```

## Dokumen

| Berkas | Isi |
|---|---|
| [docs/RISET_PASAR.md](docs/RISET_PASAR.md) | Masalah, solusi, teknologi, pembanding, matriks fitur |
| [docs/ERD.md](docs/ERD.md) | Model data dan aturan integritas |
| [docs/FONDASI.md](docs/FONDASI.md) | Persona, alur, bahasa, dan base design |
| [docs/VALIDASI.md](docs/VALIDASI.md) | Validasi awal terhadap produk sejenis |
| [docs/brand/](docs/brand/README.md) | Logo, ikon aplikasi, warna, dan sumber logo usaha contoh |
| [docs/showcase/](docs/showcase/README.md) | Tangkapan layar web dan mobile |

## Lisensi

MIT. Logo usaha contoh memakai ikon [Phosphor](https://phosphoricons.com) (MIT).
