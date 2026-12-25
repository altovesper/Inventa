import { type TaskKind, formatDate, formatNumber, formatRupiah, weekdayName } from "@inventa/domain";
import { ArrowUpRight, Mail } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LandingData } from "@/lib/landing-data";
import { ShelfScene } from "../shelf-scene";
import { InventaMark, ScriptaLogo, cx } from "../ui";
import { ForecastDemo } from "./forecast-demo";

const KIND: Record<TaskKind, { label: string; text: string }> = {
  reorder: { label: "Pesan ulang", text: "text-rust" },
  expiry: { label: "Kedaluwarsa", text: "text-ochre" },
  recount: { label: "Periksa stok", text: "text-slate" },
};

// Uses the width of the screen: the copy grows with it, the shelf runs edge to edge.
const WRAP = "mx-auto w-full max-w-[1680px] px-[clamp(20px,4.4vw,80px)]";

export function Landing({ data }: { data: LandingData }) {
  return (
    <div className="min-h-dvh">
      <a href="#isi" className="btn absolute -top-14 left-3 z-50 h-10 bg-price px-4 text-ink focus:top-3">
        Lompat ke isi
      </a>
      <Hero data={data} />
      <main id="isi">
        <Problem />
        <ShelfBoard />
        <Features data={data} />
        <Proof data={data} />
        <TwoApps />
        <ShelfBoard />
        <HowItWorks data={data} />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

const NAV: [string, string][] = [
  ["#masalah", "Masalah"],
  ["#fitur", "Solusi"],
  ["#coba", "Coba hitung"],
  ["#web-dan-mobile", "Web dan mobile"],
  ["#cara-kerja", "Cara kerja"],
];

function Hero({ data }: { data: LandingData }) {
  const top = data.tasks.slice(0, 4);
  const rest = data.tasks.slice(4);
  const restImpact = rest.reduce((s, t) => s + t.impact, 0);
  return (
    <header className="wall relative overflow-hidden">
      <div className={cx(WRAP, "relative z-10 flex h-[72px] items-center gap-6")}>
        <Link href="/" className="flex items-center gap-2.5">
          <InventaMark size={32} />
          <span className="font-display text-[23px] font-semibold text-cream">Inventa</span>
        </Link>
        <nav aria-label="Bagian halaman" className="ml-4 hidden gap-1 text-[14.5px] font-semibold lg:flex">
          {NAV.map(([href, label]) => (
            <a key={href} href={href} className="rounded-xs px-3 py-2 text-cream/90 hover:bg-white/10 hover:text-cream">
              {label}
            </a>
          ))}
        </nav>
        <Link href="/app" className="btn ml-auto h-10 border-price bg-price px-4 text-[14.5px] text-ink hover:bg-[#f6d873]">
          Buka demo
        </Link>
      </div>

      <div className={cx(WRAP, "relative grid gap-y-6 pt-8 lg:pt-10 min-[1600px]:pr-[calc(clamp(20px,4.4vw,80px)+380px)]")}>
        <p className="text-[15px] text-cream-dim">
          Gudang belakang <strong className="font-semibold text-cream">{data.tenantName}</strong>, {weekdayName(data.today)} {formatDate(data.today)}, pukul 07.15.
        </p>
        <h1 className="max-w-[17.5ch] text-[clamp(40px,4.6vw,80px)] font-bold leading-[0.98] tracking-[-0.015em] text-cream min-[1600px]:text-[clamp(80px,5vw,104px)]">
          Rak sudah tahu apa yang kurang. <span className="text-price">Inventa menuliskannya untukmu.</span>
        </h1>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-9">
          <p className="max-w-[54ch] text-[17px] leading-[1.6] text-[#dfe6e1] lg:pr-[300px] xl:pr-0 min-[1600px]:pr-0">
            Dari mutasi stok tiga bulan, Inventa menggantungkan catatan di rak: barang yang harus dipesan, batch yang harus keluar
            duluan, dan berapa Rupiah taruhannya kalau dibiarkan.
          </p>
          <div className="flex shrink-0 gap-3">
            <Link href="/app" className="btn h-12 border-price bg-price px-5 text-[15.5px] text-ink hover:bg-[#f6d873]">
              Buka demo
            </Link>
            <a href="#cara-kerja" className="btn h-12 border-cream/50 px-5 text-[15.5px] text-cream hover:bg-white/10">
              Lihat cara kerjanya
            </a>
          </div>
        </div>
      </div>

      {/* The morning receipt, spiked on a nail at the top right. */}
      <div className="absolute right-[clamp(20px,4.4vw,80px)] top-[92px] z-10 hidden w-[292px] md:block xl:top-[100px]">
        <span aria-hidden className="absolute -top-9 left-1/2 z-20 h-[70px] w-1 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#d5dcd8] to-[#7f8c86]" />
        <div className="receipt receipt-print relative rotate-[2.2deg] px-[22px] pb-8 pt-7 font-mono text-[12.5px] leading-[1.6] drop-shadow-[0_12px_14px_rgba(0,0,0,0.3)]">
          <span aria-hidden className="absolute left-1/2 top-3 size-2 -translate-x-1/2 rounded-full bg-wall" />
          <p className="mt-1 text-center text-[13px] font-bold">CATATAN PAGI</p>
          <p className="text-center text-[#5b625d]">
            {data.tenantName}
            <br />
            {formatDate(data.today, { weekday: true })} 07.15
          </p>
          <hr className="my-2.5 border-0 border-t-[1.5px] border-dashed border-[#9aa39e]" />
          {top.map((t, i) => (
            <p key={t.key} className="flex justify-between gap-3">
              <span className="truncate">
                {i + 1} {shortTitle(t.title)}
              </span>
              <span className="tabular">{formatNumber(t.impact)}</span>
            </p>
          ))}
          {rest.length > 0 ? (
            <p className="flex justify-between gap-3">
              <span>+ {rest.length} hal lain</span>
              <span className="tabular">{formatNumber(restImpact)}</span>
            </p>
          ) : null}
          <hr className="my-2.5 border-0 border-t-[1.5px] border-dashed border-[#9aa39e]" />
          <p className="flex justify-between text-[15px] font-bold">
            <span>TARUHAN</span>
            <span className="tabular">{formatRupiah(data.totalImpact)}</span>
          </p>
          <p className="mt-2 -rotate-3 font-hand text-[18px] font-bold text-rust">{data.tasks.length} hal, mulai dari no. 1</p>
        </div>
      </div>

      <div className="no-scrollbar mt-8 overflow-x-auto overflow-y-hidden overscroll-x-contain">
        <ShelfScene
          variant="hero"
          products={data.shelf.products}
          tasks={data.shelf.tasks}
          label={`Rak gudang ${data.tenantName}. Catatan tugas tergantung di bawah barangnya: ${data.tasks
            .slice(0, 4)
            .map((t, i) => `${i + 1}. ${t.title}`)
            .join("; ")}.`}
          className="min-w-[900px]"
        />
      </div>
    </header>
  );
}

function shortTitle(title: string) {
  return title.replace(/^(Pesan|Keluarkan|Hitung ulang|Tarik|Catat keluar)\s+(\d+[\d,.]*\s+\S+\s+)?/i, "").replace(/ batch .*/, ", batch");
}

function SectionHead({ title, children, light }: { title: string; children?: ReactNode; light?: boolean }) {
  return (
    <div className="max-w-[760px]">
      <h2 className={cx("text-[clamp(32px,3vw,48px)] font-bold leading-[1.04] tracking-[-0.015em]", light && "text-cream")}>{title}</h2>
      {children ? <p className={cx("mt-4 text-[17px] leading-7", light ? "text-cream-dim" : "text-muted")}>{children}</p> : null}
    </div>
  );
}

const SHOTS = [
  { src: "/shots/mobile-hari-ini.webp", title: "Hari ini", body: "Tugas yang sama dengan web, urut nilai Rupiah." },
  { src: "/shots/mobile-terima-barang.webp", title: "Terima barang", body: "Centang barang yang datang, stok bertambah." },
  { src: "/shots/mobile-opname.webp", title: "Opname", body: "Hitung buta dengan pemindai barcode." },
];

// One box per business on the shelf: kraft with a pencilled tag for the ones
// that still keep their books by hand, teal for the rest.
function HandLedger() {
  const cols = 25;
  const boxes = Array.from({ length: 100 }, (_, i) => i);
  return (
    <svg viewBox="0 0 1000 236" className="h-auto w-full" role="img" aria-label="100 kardus, 77 di antaranya berlabel tulisan tangan">
      {[0, 1, 2, 3].map((row) => (
        <g key={row}>
          <rect x="0" y={52 + row * 58} width="1000" height="5" fill="#71857c" />
        </g>
      ))}
      {boxes.map((i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        const x = 6 + col * 39.6;
        const y = 52 + row * 58;
        const hand = i < 77;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="0" y="-34" width="32" height="34" rx="1.5" fill={hand ? "#c99459" : "#1f8f81"} stroke="#10231f" strokeWidth="1.5" />
            <rect x="0" y="-34" width="32" height="6" fill={hand ? "#dcb27c" : "#3fa596"} stroke="#10231f" strokeWidth="1.5" />
            {hand ? <path d="M7 -17c4-2 8 2 12 0s5-1 6 0" fill="none" stroke="#10231f" strokeWidth="1.4" strokeLinecap="round" /> : <rect x="8" y="-20" width="16" height="7" fill="#f1e3bf" />}
          </g>
        );
      })}
    </svg>
  );
}

function Problem() {
  return (
    <section id="masalah" className={cx(WRAP, "scroll-mt-6 pt-24")}>
      <SectionHead title="Stok di rak dan stok di buku jarang sama.">
        Barang keluar lebih cepat dari catatannya. Saat pemilik sadar ada yang habis, pelanggan sudah pulang dengan tangan kosong.
      </SectionHead>
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <figure>
          <HandLedger />
          <figcaption className="mt-5 max-w-[60ch]">
            <p className="font-display text-[clamp(26px,2.4vw,38px)] font-bold leading-[1.1]">
              77 dari 100 UMKM masih mencatat keuangannya dengan tangan.
            </p>
            <p className="mt-3 text-[14px] leading-6 text-muted">
              Business Fitness Index 2024 dari OCBC dan NielsenIQ, diberitakan{" "}
              <a className="underline underline-offset-2 hover:text-ink" href="https://money.kompas.com/read/2025/11/21/154704826/77-persen-umkm-masih-catat-manual-mekari-jurnal-dan-ocbc-hadirkan-integrasi" target="_blank" rel="noopener noreferrer">
                Kompas, 21 Nov 2025
              </a>
              . Angka ini tentang pembukuan, bukan stok; survei nasional untuk pencatatan stok belum kami temukan.
            </p>
          </figcaption>
        </figure>
        <div className="border-t-2 border-ink pt-5">
          <h3 className="font-display text-[21px] font-bold">Yang ditemukan di toko-toko kecil</h3>
          <p className="mt-2 text-[15px] leading-6 text-muted">
            Studi kasus UMKM mencatat hal yang sama berulang: selisih antara stok fisik dan catatan, laporan yang terlambat, dan buku yang
            hilang atau salah tulis.
          </p>
          <p className="mt-3 text-[13px] leading-5 text-muted">
            <a className="underline underline-offset-2 hover:text-ink" href="https://ejurnal.kampusakademik.co.id/index.php/jiem/article/download/13260/10932/44506" target="_blank" rel="noopener noreferrer">Kampus Akademik</a>,{" "}
            <a className="underline underline-offset-2 hover:text-ink" href="https://jurnal.itsm.ac.id/index.php/jakuma/article/download/1886/1355/" target="_blank" rel="noopener noreferrer">ITSM</a>,{" "}
            <a className="underline underline-offset-2 hover:text-ink" href="https://openjournal.unpam.ac.id/index.php/ESIT/article/view/56230" target="_blank" rel="noopener noreferrer">Unpam</a>. Ini studi satu toko, bukan angka nasional.
          </p>
        </div>
      </div>
    </section>
  );
}

function TwoApps() {
  return (
    <section id="web-dan-mobile" className={cx(WRAP, "scroll-mt-6 py-24")}>
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] xl:items-end">
        <SectionHead title="Pemilik di meja, staf di gudang.">
          Dua aplikasi membaca buku stok yang sama. Web untuk memutuskan, ponsel untuk mencatat. Istilah, status, dan warnanya sama
          persis, jadi tidak ada yang perlu belajar dua kali.
        </SectionHead>
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <div className="border-t-2 border-ink pt-4">
            <dt className="font-display text-[21px] font-bold">Di meja kasir: aplikasi web</dt>
            <dd className="mt-2 text-[15px] leading-6 text-muted">
              Koh Hendra membuka laptop malam hari. Daftar kerja, stok dan sisa hari, kartu stok, dan draf pesanan WhatsApp ke
              pemasok.
            </dd>
          </div>
          <div className="border-t-2 border-ink pt-4">
            <dt className="font-display text-[21px] font-bold">Di gudang: aplikasi mobile</dt>
            <dd className="mt-2 text-[15px] leading-6 text-muted">
              Rina memegang ponsel dengan satu tangan. Terima barang, catat keluar dengan alasan, dan opname dengan kamera, tetap jalan
              tanpa sinyal.
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <figure>
          <div className="overflow-hidden rounded-[6px] bg-wall p-2 shadow-[0_24px_40px_-30px_#10231f]">
            <Image
              src="/shots/web-hari-ini.png"
              alt="Layar Hari ini di aplikasi web Inventa untuk Kafe Teduh"
              width={1440}
              height={900}
              className="h-auto w-full rounded-[3px]"
            />
          </div>
          <figcaption className="mt-3 text-[13.5px] text-muted">Aplikasi web, layar Hari ini untuk Kafe Teduh, 1440 px.</figcaption>
        </figure>
        <ul className="grid grid-cols-3 gap-4">
          {SHOTS.map((shot) => (
            <li key={shot.src}>
              <div className="overflow-hidden rounded-[22px] bg-ink p-[5px]">
                <Image src={shot.src} alt={`Layar ${shot.title} di aplikasi mobile Inventa`} width={540} height={1200} className="h-auto w-full rounded-[17px]" />
              </div>
              <p className="mt-3 text-[15px] font-bold">{shot.title}</p>
              <p className="mt-0.5 text-[13px] leading-5 text-muted">{shot.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Feature({ n, title, body, children, flip }: { n: string; title: string; body: ReactNode; children: ReactNode; flip?: boolean }) {
  return (
    <div className={cx("group grid items-start gap-12 border-t-2 border-steel pb-16 pt-0 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-20", flip && "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]")}>
      <div className={cx(flip && "lg:order-2")}>
        <PriceTag n={n} />
        <h3 className="mt-5 text-[clamp(26px,2.2vw,34px)] font-bold leading-[1.1]">{title}</h3>
        <div className="mt-4 max-w-[52ch] space-y-3 text-[16px] leading-7 text-muted">{body}</div>
      </div>
      <div className={cx("lg:pt-12", flip && "lg:order-1")}>{children}</div>
    </div>
  );
}

function Features({ data }: { data: LandingData }) {
  return (
    <section id="fitur" className={cx(WRAP, "scroll-mt-6 pt-28")}>
      <SectionHead title="Setiap celah di buku stok, satu pekerjaan pagi.">
        Catatan yang tertinggal, barang yang lewat tanggal, dan angka yang tidak bisa dijelaskan. Inventa menutup masing-masing dengan
        satu tugas di daftar pagi, lengkap dengan nilai Rupiahnya.
      </SectionHead>

      <div className="mt-14">
        <Feature
          n="1"
          title="Daftar kerja harian, urut Rupiah"
          body={
            <>
              <p>
                Setiap pagi Inventa menyusun tugas dari stok, penjualan, dan tanggal kedaluwarsa. Yang paling mahal bila dibiarkan ada di
                atas, lengkap dengan alasan angkanya.
              </p>
              <p>Pesan ulang dihitung dari kecepatan jual, waktu tunggu pemasok, dan cadangan. Selisih opname yang berulang memicu hitung ulang.</p>
            </>
          }
        >
          <div className="sheet overflow-hidden">
            <div className="flex items-baseline justify-between px-6 pb-3 pt-5">
              <p className="font-display text-[21px] font-bold">Daftar kerja {data.tenantName}</p>
              <p className="text-[13px] text-muted">{formatDate(data.today, { weekday: true })}</p>
            </div>
            <ol>
              {data.tasks.slice(0, 5).map((t, i) => (
                <li key={t.key} className="grid h-[68px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 border-t border-line-soft px-6">
                  <span aria-hidden className={cx("font-hand text-[24px] font-bold", i === 0 ? "text-rust" : "text-ink")}>
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className={cx("stamp", KIND[t.kind].text)}>{KIND[t.kind].label}</span>
                    <span className="block truncate font-display text-[17px] font-bold leading-6">{t.title}</span>
                  </span>
                  <span className="font-display text-[19px] font-bold tabular">{formatRupiah(t.impact)}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-baseline justify-between border-t-2 border-ink px-6 py-4">
              <span className="font-bold">Taruhan hari ini</span>
              <span className="font-display text-[28px] font-bold tabular">{formatRupiah(data.totalImpact)}</span>
            </div>
          </div>
        </Feature>

        <Feature
          flip
          n="2"
          title="Pesanan ke pemasok lewat WhatsApp"
          body={
            <>
              <p>
                Semua barang yang perlu dipesan dari satu pemasok digabung jadi satu nota. Satu klik membuka WhatsApp dengan draf siap
                kirim, dan pesanan tercatat sebagai terkirim.
              </p>
              <p>Jumlah dibulatkan ke satuan beli pemasok, misalnya dus isi 12, dan tanggal kedatangan dihitung dari waktu tunggunya.</p>
            </>
          }
        >
          {/* The order draft as the web app shows it: one card in the same family as the work list. */}
          <div className="sheet overflow-hidden">
            <div className="flex items-baseline justify-between gap-4 px-6 pb-3 pt-5">
              <p className="font-display text-[21px] font-bold">Pesanan ke {data.order.supplierName}</p>
              <p className="font-mono text-[12.5px] text-muted">PO-2026-0042</p>
            </div>
            <ul>
              {data.order.lines.map((l) => (
                <li key={l.name} className="flex h-[52px] items-center justify-between gap-4 border-t border-line-soft px-6">
                  <span className="truncate font-display text-[17px] font-bold">{l.name}</span>
                  <span className="shrink-0 font-display text-[19px] font-bold tabular">
                    {formatNumber(l.qty)} <span className="text-[15px] font-semibold text-muted">{l.unit}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-line bg-paper px-6 py-5">
              <p className="text-[13px] font-semibold text-muted">Draf pesan untuk {data.order.contactName ?? data.order.supplierName}</p>
              <p className="mt-2 whitespace-pre-line border-l-[3px] border-teal pl-4 text-[15px] leading-6 text-ink">{data.order.message}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t-2 border-ink px-6 py-4">
              <span className="btn h-10 border-teal bg-teal px-4 text-[14.5px] text-cream">Buka di WhatsApp</span>
              <span className="text-[13.5px] text-muted">Pesan belum terkirim sampai kamu menekan kirim di WhatsApp.</span>
            </div>
          </div>
        </Feature>

        <Feature
          n="3"
          title="Kartu stok yang bisa ditelusuri"
          body={
            <>
              <p>
                Angka stok tidak pernah diketik langsung. Setiap perubahan adalah mutasi yang tercatat siapa, kapan, dan alasannya;
                saldo dihitung dari semua mutasi, persis seperti kartu stok kertas di gudang.
              </p>
              <p>Salah catat dibetulkan dengan mutasi koreksi, bukan dihapus. Barang keluar mengikuti FEFO: yang kedaluwarsa lebih dulu, keluar lebih dulu.</p>
            </>
          }
        >
          <StockCard data={data} />
        </Feature>
      </div>
    </section>
  );
}

/** The paper stock card pinned to every shelf, filled from the ledger. */
function StockCard({ data }: { data: LandingData }) {
  return (
    <div className="relative rotate-[0.6deg] bg-[#fbf6e6] px-7 pb-6 pt-8 shadow-[0_0_0_1px_#e0d6bb,0_20px_34px_-26px_#10231f]">
      <span aria-hidden className="absolute left-1/2 top-3 size-3 -translate-x-1/2 rounded-full bg-paper shadow-[inset_0_1px_2px_#0003]" />
      <div className="flex items-end justify-between border-b-2 border-[#8a3c2a] pb-2">
        <div>
          <p className="font-mono text-[12px] font-bold text-[#8a3c2a]">Kartu stok</p>
          <p className="mt-1 font-display text-[22px] font-bold">{data.trace.productName}</p>
        </div>
        <p className="text-right font-mono text-[12px] text-muted">
          {data.trace.sku}
          <br />
          sisa <strong className="text-[15px] text-ink">{formatNumber(data.trace.onHand)}</strong> {data.trace.unit}
        </p>
      </div>
      <table className="w-full text-[13.5px]">
        <thead>
          <tr className="border-b border-[#8a3c2a]/50 text-[#8a3c2a]">
            <th className="py-2 text-left font-mono text-[11.5px] font-semibold">Tanggal</th>
            <th className="py-2 text-left font-mono text-[11.5px] font-semibold">Keterangan</th>
            <th className="py-2 text-right font-mono text-[11.5px] font-semibold">Masuk</th>
            <th className="py-2 text-right font-mono text-[11.5px] font-semibold">Keluar</th>
            <th className="py-2 text-right font-mono text-[11.5px] font-semibold">Sisa</th>
          </tr>
        </thead>
        <tbody>
          {data.trace.rows.slice(0, 5).flatMap((r, i) => [
            r.gap ? (
              <tr key={`gap-${i}`} className="h-[26px] border-b border-[#c9bfa0]">
                <td colSpan={5} className="text-center font-mono text-[12px] text-muted">beberapa penjualan sebelumnya</td>
              </tr>
            ) : null,
            <tr key={i} className={cx("h-[38px] border-b border-[#c9bfa0]", r.delta > 0 && "bg-teal-soft")}>
              <td className="font-mono text-[12px] text-muted">{formatDate(r.date)}</td>
              <td>{r.label}</td>
              <td className="text-right font-mono tabular text-teal">{r.delta > 0 ? formatNumber(r.delta) : ""}</td>
              <td className="text-right font-mono tabular">{r.delta < 0 ? formatNumber(-r.delta) : ""}</td>
              <td className="text-right font-display text-[16px] font-bold tabular">{formatNumber(r.balance)}</td>
            </tr>,
          ])}
        </tbody>
      </table>
      <p className="mt-3 font-hand text-[18px] font-bold text-rust">Salah catat? Tulis baris baru, jangan dicoret.</p>
    </div>
  );
}

function Proof({ data }: { data: LandingData }) {
  return (
    <section id="coba" className="wall mt-12 scroll-mt-6">
      <ShelfBoard flush />
      <div className={cx(WRAP, "py-24")}>
        <SectionHead light title="Geser stoknya, lihat kapan harus pesan.">
          Ini fungsi prakiraan yang sama dengan yang dipakai aplikasi, berjalan di halaman ini dengan penjualan 28 hari dari data demo.
          Rata-rata tertimbang (hari terbaru lebih berat) dikalikan faktor hari, lalu stok dijalankan maju hari demi hari sampai habis.
        </SectionHead>
        <div className="mt-10 text-ink">
          <ForecastDemo demo={data.demo} today={data.today} />
        </div>

        <div className="mt-20 grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
          <div>
            <h3 className="text-[clamp(26px,2.2vw,34px)] font-bold leading-[1.1] text-cream">Tiga usaha, tiga rak yang dikunci terpisah.</h3>
            <p className="mt-3 max-w-[52ch] text-[16px] leading-7 text-cream-dim">
              Isolasi tidak dijaga oleh kode aplikasi saja, tetapi oleh Row-Level Security di Postgres. Uji di samping dijalankan terhadap
              basis data sungguhan setiap kali halaman ini dibuat: tiap usaha mencoba membaca, menulis, dan mengubah data usaha lain.
            </p>
            <p className="mt-6 flex items-baseline gap-3">
              <span className="font-display text-[52px] font-bold leading-none text-price tabular">
                {data.isolation.passed}/{data.isolation.total}
              </span>
              <span className="text-[15px] text-cream-dim">uji lulus, tidak ada baris yang bocor</span>
            </p>
          </div>
          <div className="sheet overflow-hidden text-ink">
            <table className="w-full text-[14px]">
              <caption className="sr-only">Contoh uji isolasi</caption>
              <thead>
                <tr className="border-b border-line">
                  <th className="px-6 py-3 text-left text-[13px] font-semibold text-muted">Percobaan</th>
                  <th className="py-3 text-left text-[13px] font-semibold text-muted">Dari usaha ke usaha</th>
                  <th className="px-6 py-3 text-right text-[13px] font-semibold text-muted">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {data.isolation.examples.map((c, i) => (
                  <tr key={i} className="h-[58px] border-b border-line-soft last:border-b-0">
                    <td className="px-6 font-bold">{c.name}</td>
                    <td className="text-muted">
                      {c.acting} ke {c.target}
                    </td>
                    <td className="px-6 text-right">
                      <span className={cx("stamp", c.passed ? "text-teal" : "text-rust")}>{c.passed ? "Ditolak" : "Bocor"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-line bg-paper/60 px-6 py-3 text-[13px] text-muted">
              Menampilkan {data.isolation.examples.length} dari {data.isolation.total} uji. Daftar lengkap ada di packages/db/src/isolation.ts.
            </p>
          </div>
        </div>
      </div>
      <ShelfBoard flush />
    </section>
  );
}

const PIPELINE: [string, string][] = [
  ["Mutasi", "Setiap masuk, keluar, opname, dan koreksi ditulis sebagai baris baru."],
  ["Postgres + RLS", "Skema produksi berjalan di browser lewat PGlite, dengan kebijakan per usaha."],
  ["Saldo turunan", "Stok dan permintaan harian adalah tampilan yang dihitung, bukan kolom yang diedit."],
  ["Prakiraan", "Rata-rata tertimbang 28 hari, faktor hari, lalu simulasi maju sampai habis."],
  ["Hari ini", "Tugas diberi nilai Rupiah dan diurutkan. Pengguna tinggal mengerjakan."],
];

function HowItWorks({ data }: { data: LandingData }) {
  return (
    <section id="cara-kerja" className={cx(WRAP, "scroll-mt-6 py-28")}>
      <SectionHead title="Dari buku besar sampai daftar kerja.">
        Bagian ini untuk pembaca teknis. Semua yang tampil di aplikasi diturunkan dari satu sumber: {formatNumber(data.counts.movements)}{" "}
        mutasi selama {data.counts.historyDays} hari di {data.counts.tenants} usaha dan {formatNumber(data.counts.products)} produk, yang
        hanya bisa ditambah.
      </SectionHead>

      {/* Steps hang on one rail, like labels on a shelf lip. */}
      <ol className="relative mt-14 grid gap-6 md:grid-cols-5 md:gap-0">
        <span aria-hidden className="absolute inset-x-0 top-[13px] hidden h-[10px] bg-steel md:block" />
        {PIPELINE.map(([title, body], i) => (
          <li key={title} className="relative md:pr-8">
            <span className="relative z-10 inline-flex h-9 items-center bg-price px-3 font-mono text-[12.5px] font-bold text-ink">{`0${i + 1}`}</span>
            <p className="mt-4 font-display text-[20px] font-bold">{title}</p>
            <p className="mt-1.5 text-[14.5px] leading-[23px] text-muted">{body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-16 grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
        <dl className="space-y-7">
          <div>
            <dt className="font-display text-[21px] font-bold">Tumpukan</dt>
            <dd className="mt-1 text-[15.5px] leading-[26px] text-muted">
              Next.js 16, React 19, TypeScript strict, Tailwind CSS 4, Drizzle ORM, PGlite. Logika stok di paket domain terpisah yang juga
              dipakai aplikasi mobile.
            </dd>
          </div>
          <div>
            <dt className="font-display text-[21px] font-bold">Pagar data</dt>
            <dd className="mt-1 text-[15.5px] leading-[26px] text-muted">
              Aplikasi masuk sebagai peran tanpa hak melewati RLS. Mutasi dilindungi pemicu dan REVOKE, jadi riwayat tidak bisa ditulis
              ulang.
            </dd>
          </div>
          <div>
            <dt className="font-display text-[21px] font-bold">Rak yang digambar dari data</dt>
            <dd className="mt-1 text-[15.5px] leading-[26px] text-muted">
              Rak di atas halaman ini adalah SVG yang disusun dari stok sungguhan: isi tiap slot mengikuti sisa hari, slot kosong berarti
              habis, cap EXP berasal dari batch yang hampir kedaluwarsa.
            </dd>
          </div>
        </dl>
        <figure className="overflow-hidden rounded-[6px]">
          <figcaption className="flex items-center justify-between bg-wall px-5 py-2.5 font-mono text-[12px] text-cream-dim">
            <span>migrations/0001_rls_and_ledger_guards.sql</span>
            <span>potongan</span>
          </figcaption>
          <pre className="overflow-x-auto bg-wall-deep px-5 py-4 font-mono text-[13px] leading-[22px] text-[#e4efe9]">
            <code>{`-- Applied to every tenant-owned table (%I = table name).
CREATE POLICY tenant_isolation ON %I
  USING (tenant_id = app_tenant_id())
  WITH CHECK (tenant_id = app_tenant_id());

-- Viewers may read, never write.
CREATE POLICY viewer_insert ON %I AS RESTRICTIVE
  FOR INSERT WITH CHECK (app_role() <> 'viewer');

-- The ledger is append-only for the app role.
REVOKE UPDATE, DELETE ON movements, movement_lines
  FROM inventa_app;`}</code>
          </pre>
        </figure>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="wall">
      <div className={cx(WRAP, "grid items-center gap-10 py-20 lg:grid-cols-[minmax(0,1fr)_auto]")}>
        <div className="flex items-start gap-8">
          <ScriptaLogo size={84} tone="bare" />
          <div>
            <h2 className="text-[clamp(30px,2.6vw,42px)] font-bold leading-[1.08] text-cream">Punya usaha atau ide aplikasi yang mirip?</h2>
            <p className="mt-3 max-w-[640px] text-[16.5px] leading-7 text-cream-dim">
              Inventa adalah salah satu produk yang kami bangun di SCRIPTA Team, dari riset, model data, dan desain
              sampai aplikasi web dan mobile. Ceritakan kebutuhanmu, kami bantu mewujudkannya.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <a href="https://scripta.web.id" target="_blank" rel="noopener noreferrer" className="btn h-12 border-price bg-price px-5 text-[15.5px] text-ink hover:bg-[#f6d873]">
            Kunjungi scripta.web.id <ArrowUpRight aria-hidden size={17} strokeWidth={2.5} />
          </a>
          <a href="mailto:works.scripta@gmail.com?subject=Project%20sejenis%20Inventa" className="btn h-12 border-cream/50 px-5 text-[15.5px] text-cream hover:bg-white/10">
            <Mail aria-hidden size={16} strokeWidth={2.25} /> Hubungi kami
          </a>
        </div>
      </div>
    </section>
  );
}

/** A run of the hero's angle-iron shelf board, edge to edge, used where one
 * part of the page ends and the next begins. */
function ShelfBoard({ flush }: { flush?: boolean }) {
  return <div aria-hidden className={cx("shelf-board", !flush && "my-0")} />;
}

/** The yellow shelf price tag, hung on a cord from the steel rule above. */
function PriceTag({ n }: { n: string }) {
  return (
    <span aria-hidden className="relative block h-[86px] w-[64px]">
      <span className="absolute left-1/2 top-0 h-[34px] w-[2px] -translate-x-1/2 bg-steel" />
      <span className="price-tag absolute left-0 top-[30px] flex h-[52px] w-[64px] origin-top items-end justify-center bg-price pb-1.5 font-display text-[30px] font-bold leading-none text-ink shadow-[3px_3px_0_#10231f]">
        <span className="absolute left-1/2 top-[6px] size-[7px] -translate-x-1/2 rounded-full bg-paper ring-[1.5px] ring-ink" />
        {n}
      </span>
    </span>
  );
}

const FOOT: [string, [string, string][]][] = [
  ["Coba", [["/app", "Buka demo"], ["/app/kafe-teduh/panduan", "Panduan"], ["#coba", "Hitung prakiraan"]]],
  ["Pelajari", [["#masalah", "Masalah"], ["#fitur", "Solusi"], ["#cara-kerja", "Cara kerja"]]],
  ["Tentang", [["https://scripta.web.id", "SCRIPTA Team"], ["https://github.com/altovesper/Inventa", "Kode sumber"]]],
];

function Footer() {
  return (
    <footer className="bg-wall-deep text-cream">
      <div className={cx(WRAP, "grid gap-12 py-16 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]")}>
        <div>
          <Link href="/" className="flex items-center gap-2.5">
            <InventaMark size={30} />
            <span className="font-display text-[22px] font-semibold">Inventa</span>
          </Link>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-6 text-cream-dim">Rak yang tahu apa yang kurang, dan pesanan yang siap dikirim ke pemasok.</p>
          <Link href="/app" className="btn mt-6 h-11 border-price bg-price px-5 text-[15px] text-ink hover:bg-[#f6d873]">
            Buka demo
          </Link>
        </div>
        <nav aria-label="Tautan kaki" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOT.map(([head, links]) => (
            <div key={head}>
              <p className="font-display text-[17px] font-semibold">{head}</p>
              <ul className="mt-3 space-y-2 text-[14.5px] text-cream-dim">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <a href={href} className="hover:text-cream" {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className={cx(WRAP, "flex flex-wrap items-center gap-3 py-5 text-[13px] text-cream-dim")}>
          <ScriptaLogo size={22} tone="bare" />
          <span>
            Inventa dibangun oleh <strong className="text-cream">SCRIPTA Team</strong>. Nama usaha dan orang di layar adalah karangan.
          </span>
        </div>
      </div>
    </footer>
  );
}
