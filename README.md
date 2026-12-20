# Inventa

Tahu kapan stok habis, sebelum habis.

Inventa adalah aplikasi inventaris multi-usaha (web dan mobile) untuk usaha kecil: setiap produk menunjukkan sisa hari sebelum stok habis, setiap angka stok bisa ditelusuri sampai ke mutasi asalnya, dan data tiap usaha terisolasi dengan Row-Level Security yang diuji.

> Proyek contoh oleh [SCRIPTA Team](https://scripta.web.id). Semua usaha, produk, dan data adalah fiktif.

## Status

Dalam pengerjaan. Riset, model data, dan fondasi desain sudah selesai; kode menyusul per fitur.

## Dokumen

| Berkas | Isi |
|---|---|
| [docs/RISET_PASAR.md](docs/RISET_PASAR.md) | Masalah, solusi, teknologi, pembanding, matriks fitur |
| [docs/ERD.md](docs/ERD.md) | Model data dan aturan integritas |
| [docs/FONDASI.md](docs/FONDASI.md) | Persona, alur, bahasa, dan base design |
| [docs/VALIDASI.md](docs/VALIDASI.md) | Validasi awal terhadap produk sejenis |

## Lisensi

MIT

## Menjalankan

Butuh Node 24 dan pnpm 11.

```
pnpm install
pnpm test
pnpm typecheck
```
