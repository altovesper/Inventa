"use client";

import { ArrowRight, Monitor, Smartphone } from "lucide-react";
import Link from "next/link";
import { useTenant } from "@/lib/tenant";
import { Eyebrow, Kbd, cx } from "./ui";

const DAY = [
  {
    when: "07.30",
    who: "Pemilik, di web",
    title: "Buka Hari ini",
    body: "Daftar kerja sudah disusun dari stok, penjualan 28 hari, dan tanggal kedaluwarsa. Yang paling mahal bila dibiarkan ada di atas.",
  },
  {
    when: "07.35",
    who: "Pemilik, di web",
    title: "Kerjakan tugas teratas",
    body: "Pesan ulang membuka draf pesanan ke pemasok. Kirim lewat WhatsApp; pesanan tercatat sebagai Dalam pesanan.",
  },
  {
    when: "10.00",
    who: "Staf gudang, di ponsel",
    title: "Terima barang",
    body: "Barang datang dicentang di aplikasi mobile. Jumlah dan tanggal kedaluwarsa batch baru dicatat sebagai mutasi masuk.",
  },
  {
    when: "Siang",
    who: "Staf gudang, di ponsel",
    title: "Catat keluar dan pindai",
    body: "Barang rusak, dipakai sendiri, atau keluar dari gudang dicatat dengan alasannya. Batch yang paling dekat kedaluwarsa keluar lebih dulu.",
  },
  {
    when: "Sabtu",
    who: "Staf gudang, di ponsel",
    title: "Opname",
    body: "Hitung rak dengan memindai barcode. Selisih dengan catatan menjadi mutasi koreksi; selisih yang berulang muncul sebagai tugas Periksa stok.",
  },
];

const KEYS: { keys: string[]; action: string }[] = [
  { keys: ["J", "K"], action: "Pilih tugas di daftar kerja" },
  { keys: ["Enter"], action: "Kerjakan tugas yang dipilih" },
  { keys: ["T"], action: "Tunda tugas sampai besok" },
  { keys: ["/"], action: "Cari produk" },
  { keys: ["G", "H"], action: "Ke Hari ini" },
  { keys: ["G", "P"], action: "Ke Produk" },
  { keys: ["G", "U"], action: "Ke Panduan" },
];

export function GuideScreen() {
  const { tenant } = useTenant();
  const base = `/app/${tenant.slug}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-12">
      <article className="min-w-0">
        <Eyebrow>Panduan · 3 menit</Eyebrow>
        <h1 className="mt-4 text-[40px] font-bold leading-[1.08] tracking-[-0.015em]">Inventa untuk apa?</h1>
        <p className="mt-4 max-w-[680px] text-[17px] leading-7 text-muted">
          Inventa membantu toko, kafe, dan apotek kecil menjawab satu pertanyaan setiap pagi:{" "}
          <strong className="font-bold text-ink">barang mana yang harus diurus hari ini, dan berapa ruginya kalau tidak?</strong> Aplikasi
          menghitungnya dari catatan stok, lalu menyusun daftar kerja yang diurutkan dari nilai Rupiah terbesar.
        </p>

        <Section n="01" title="Dua aplikasi, satu buku stok">
          <div className="grid grid-cols-2 gap-4">
            <Surface
              icon={Monitor}
              name="Web"
              where="Di meja, untuk Pemilik dan Manajer"
              items={[
                "Hari ini: daftar kerja dan rekap kerugian",
                "Produk: stok, sisa hari, dan kartu stok tiap barang",
                "Pesanan ke pemasok lewat draf WhatsApp",
                "Ganti usaha dan pengguna",
              ]}
            />
            <Surface
              icon={Smartphone}
              name="Mobile"
              where="Di gudang, untuk Staf gudang"
              items={[
                "Terima barang dari pesanan pemasok",
                "Catat barang masuk dan keluar dengan alasan",
                "Opname dengan pemindai barcode",
                "Tetap mencatat walau tanpa sinyal",
              ]}
            />
          </div>
          <p className="mt-4 text-[15px] leading-6 text-muted">
            Keduanya memakai istilah, status, dan warna yang sama. Tugas Pesan ulang di web adalah tugas yang sama di ponsel.
          </p>
        </Section>

        <Section n="02" title="Alur satu hari">
          <ol className="sheet overflow-hidden">
            {DAY.map((step, i) => (
              <li key={step.title} className={cx("grid grid-cols-[88px_minmax(0,1fr)] gap-5 px-6 py-4", i > 0 && "border-t-[1.5px] border-ink/10")}>
                <span className="font-mono text-[13px] tabular text-muted">{step.when}</span>
                <span>
                  <span className="label-mono text-[10px]">{step.who}</span>
                  <span className="mt-1 block text-[16px] font-bold">{step.title}</span>
                  <span className="mt-0.5 block text-[14.5px] leading-6 text-muted">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Section>

        <Section n="03" title="Bagaimana web dan mobile tersambung">
          <div className="space-y-3 text-[15.5px] leading-7 text-muted">
            <p>
              Stok tidak pernah diedit langsung. Setiap perubahan, dari ponsel maupun web, disimpan sebagai <strong className="text-ink">mutasi</strong>{" "}
              (masuk, keluar, opname, koreksi). Stok, sisa hari, dan daftar kerja dihitung ulang dari mutasi itu.
            </p>
            <p>
              Pada produk sungguhan, web dan mobile menulis ke satu basis data Postgres yang sama, dengan aturan akses per usaha (Row-Level Security).
              Barang yang diterima staf di ponsel langsung menambah stok dan menghapus tugas Pesan ulang di web pemilik.
            </p>
            <div className="rounded-md border-[1.5px] border-ochre/40 bg-ochre-soft px-4 py-3 text-[14.5px] leading-6 text-ink">
              <strong>Di demo ini keduanya belum tersambung.</strong> Web menyimpan data contoh di Postgres yang berjalan di browser (PGlite), mobile di
              memori ponsel. Keduanya mulai dari data contoh yang sama, jadi angkanya cocok, tetapi perubahan di satu perangkat tidak muncul di perangkat
              lain.
            </div>
          </div>
        </Section>

        <Section n="04" title="Belum ada di demo">
          <ul className="grid grid-cols-2 gap-x-8 gap-y-2 text-[15px] leading-6 text-muted">
            {["Menambah atau mengubah data produk dan pemasok", "Impor penjualan dari aplikasi kasir", "Mencetak label barcode", "Sinkron langsung antara web dan ponsel"].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden className="mt-[9px] size-1.5 shrink-0 bg-muted" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] text-muted">Produk dan penjualan berasal dari data contoh yang dibuat ulang setiap kali demo direset.</p>
        </Section>
      </article>

      <aside className="sticky top-[100px] space-y-4">
        <div className="sheet">
          <div className="border-b-[1.5px] border-ink bg-teal-soft px-5 py-2.5">
            <span className="label-mono text-ink">Mulai dari sini</span>
          </div>
          <div className="space-y-1 p-2">
            <StartLink href={`${base}/hari-ini`} title="Buka Hari ini" body="Lihat tugas pagi ini dan kerjakan yang teratas." />
            <StartLink href={`${base}/produk`} title="Telusuri produk" body="Klik satu baris untuk melihat kartu stoknya." />
          </div>
        </div>
        <div className="sheet">
          <div className="border-b-[1.5px] border-ink bg-paper px-5 py-2.5">
            <span className="label-mono text-ink">Pintasan papan ketik</span>
          </div>
          <dl className="divide-y-[1.5px] divide-ink/8 px-5">
            {KEYS.map((k) => (
              <div key={k.action} className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[13.5px]">{k.action}</dt>
                <dd className="flex shrink-0 gap-1">
                  {k.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="px-1 text-[13px] leading-5 text-muted">
          Semua usaha, orang, dan angka di sini fiktif. Tanggal demo dikunci di 21 Des 2026 agar angka selalu sama.
        </p>
      </aside>
    </div>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-baseline gap-3 border-b-[1.5px] border-ink pb-2.5">
        <span className="font-mono text-[12px] text-muted">{n}</span>
        <h2 className="text-[22px] font-bold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Surface({ icon: Icon, name, where, items }: { icon: typeof Monitor; name: string; where: string; items: string[] }) {
  return (
    <div className="sheet p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-sm bg-pine text-sheet">
          <Icon aria-hidden size={18} strokeWidth={2.2} />
        </span>
        <span>
          <span className="block text-[17px] font-bold leading-5">{name}</span>
          <span className="block text-[13px] text-muted">{where}</span>
        </span>
      </div>
      <ul className="mt-4 space-y-1.5 text-[14.5px] leading-6">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <span aria-hidden className="mt-[9px] size-1.5 shrink-0 bg-teal" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StartLink({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-sm px-3 py-2.5 hover:bg-paper">
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-bold">{title}</span>
        <span className="block text-[13px] text-muted">{body}</span>
      </span>
      <ArrowRight aria-hidden size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
