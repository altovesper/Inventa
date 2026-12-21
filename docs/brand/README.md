# Identitas Inventa

Buka `index.html` untuk lembar identitas lengkap.

## Gagasan

Mark Inventa adalah huruf **I** yang juga dibaca sebagai penampang rak dua tingkat (atau balok-I gudang). Satu peti berwarna karat duduk di rak bawah: barang yang hari ini perlu dipesan, ditarik, atau dihitung ulang. Warna karat sama dengan status "Pesan ulang" di aplikasi.

## Berkas

| Berkas | Pakai untuk |
|---|---|
| `inventa-mark.svg` | Mark di latar terang |
| `inventa-mark-reverse.svg` | Mark di latar pinus |
| `inventa-mark-mono.svg` | Satu warna, di bawah 16 px atau cetak satu warna |
| `inventa-lockup.svg`, `inventa-lockup-reverse.svg` | Mark dan wordmark (IBM Plex Sans SemiBold, sudah jadi garis) |
| `inventa-app-icon.svg`, `.png` | Ikon aplikasi 1024 px, tanpa sudut; platform memotong sendiri |

Aset aplikasi ada di `apps/mobile/assets/` (ikon, ikon adaptif Android, splash, favicon) dan `apps/web/app/icon.svg`.

## Konstruksi

Kisi 24 satuan. Sayap 24 × 5, tiang 6 × 14 (x 9 sampai 15), peti 7,5 × 7,5 dengan celah 1,5 ke tiang dan ke rak, sudut 1. Ruang kosong minimal setinggi satu sayap di setiap sisi.

## Warna

Pinus `#0F3D37`, krem `#F5F4F0`, karat `#B2421C`, karat terang `#E8774A` (hanya di latar gelap).

## Jangan

- Memutar, memiringkan, atau memberi bayangan.
- Mengganti warna peti. Karat berarti "perlu diurus".
- Memindahkan peti ke rak atas atau menambah peti.

## Logo contoh usaha

Usaha di data demo (Kafe Teduh, Toko Sumber Rejeki, Apotek Sehat Sentosa) fiktif. Logonya ikon isi penuh dari [Phosphor Icons](https://phosphoricons.com) (lisensi MIT) di atas bentuk berwarna usaha:

| Usaha | Ikon Phosphor | Bentuk |
|---|---|---|
| Kafe Teduh | `coffee` | lingkaran |
| Toko Sumber Rejeki | `storefront` | persegi |
| Apotek Sehat Sentosa | `first-aid` | persegi membulat |

Path ikonnya ada di `packages/db/src/seed/logos.ts` dan dipakai web maupun mobile.
