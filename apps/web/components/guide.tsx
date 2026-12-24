"use client";

import { ArrowRight, Monitor, Smartphone } from "lucide-react";
import Link from "next/link";
import { useTenant } from "@/lib/tenant";
import { APP_WRAP, PageBand } from "./stockroom";
import { Kbd, cx } from "./ui";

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
    <>
    <PageBand
      title="Inventa untuk apa?"
      lede={
        <>
          Inventa membantu toko, kafe, dan apotek kecil menjawab satu pertanyaan setiap pagi:{" "}
          <strong className="font-bold text-cream">barang mana yang harus diurus hari ini, dan berapa ruginya kalau tidak?</strong> Bacanya
          sekitar tiga menit.
        </>
      }
    />
    <div className={cx(APP_WRAP, "grid items-start gap-12 pt-4 lg:grid-cols-[minmax(0,1fr)_340px]")}>
      <article className="min-w-0 max-w-[920px]">
        <Section n="1" title="Dua aplikasi, satu buku stok">
          <div className="grid gap-4 sm:grid-cols-2">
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

        <Section n="2" title="Alur satu hari">
          <ol className="sheet overflow-hidden">
            {DAY.map((step, i) => (
              <li key={step.title} className={cx("grid grid-cols-[64px_minmax(0,1fr)] gap-3 px-4 py-4 sm:grid-cols-[88px_minmax(0,1fr)] sm:gap-5 sm:px-6", i > 0 && "border-t border-line-soft")}>
                <span className="font-mono text-[13px] tabular text-muted">{step.when}</span>
                <span>
                  <span className="text-[12.5px] font-semibold text-teal">{step.who}</span>
                  <span className="mt-1 block text-[16px] font-bold">{step.title}</span>
                  <span className="mt-0.5 block text-[14.5px] leading-6 text-muted">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Section>

        <Section n="3" title="Bagaimana web dan mobile tersambung">
          <div className="space-y-3 text-[15.5px] leading-7 text-muted">
            <p>
              Stok tidak pernah diedit langsung. Setiap perubahan, dari ponsel maupun web, disimpan sebagai <strong className="text-ink">mutasi</strong>{" "}
              (masuk, keluar, opname, koreksi). Stok, sisa hari, dan daftar kerja dihitung ulang dari mutasi itu.
            </p>
            <p>
              Pada produk sungguhan, web dan mobile menulis ke satu basis data Postgres yang sama, dengan aturan akses per usaha (Row-Level Security).
              Barang yang diterima staf di ponsel langsung menambah stok dan menghapus tugas Pesan ulang di web pemilik.
            </p>
            <div className="rounded-xs bg-manila px-4 py-3 text-[14.5px] leading-6 text-ink">
              <strong>Saat ini keduanya belum tersambung langsung.</strong> Web menyimpan data di Postgres yang berjalan di browser (PGlite), mobile di
              perangkat. Keduanya memakai data awal yang sama, jadi angkanya cocok, tetapi perubahan di satu perangkat belum muncul di perangkat
              lain.
            </div>
          </div>
        </Section>

        <Section n="4" title="Yang belum ada di demo">
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 text-[15px] leading-6 text-muted">
            {["Menambah atau mengubah data produk dan pemasok", "Impor penjualan dari aplikasi kasir", "Mencetak label barcode", "Sinkron langsung antara web dan ponsel"].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden className="mt-[9px] size-1.5 shrink-0 bg-muted" />
                {item}
              </li>
            ))}
          </ul>
        </Section>
      </article>

      <aside className="space-y-4 lg:sticky lg:top-[84px] lg:mt-12">
        <div className="sheet">
          <h2 className="border-b border-line px-5 py-3 text-[16px] font-bold">Mulai dari sini</h2>
          <div className="space-y-1 p-2">
            <StartLink href={`${base}/hari-ini`} title="Buka Hari ini" body="Lihat tugas pagi ini dan kerjakan yang teratas." />
            <StartLink href={`${base}/produk`} title="Telusuri produk" body="Klik satu baris untuk melihat kartu stoknya." />
          </div>
        </div>
        <div className="sheet max-md:hidden">
          <h2 className="border-b border-line px-5 py-3 text-[16px] font-bold">Pintasan papan ketik</h2>
          <dl className="divide-y divide-line-soft px-5">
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
      </aside>
    </div>
    </>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline gap-3">
        <span aria-hidden className="font-hand text-[28px] font-bold leading-none text-rust">{n}</span>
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
        <span className="flex size-9 items-center justify-center rounded-xs bg-wall text-cream">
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
