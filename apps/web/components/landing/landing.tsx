import { type TaskKind, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { ArrowRight, ArrowUpRight, Check, Mail, Monitor, Smartphone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LandingData } from "@/lib/landing-data";
import { InventaMark, ScriptaLogo, buttonClass, cx } from "../ui";
import { ForecastDemo } from "./forecast-demo";

const KIND: Record<TaskKind, { label: string; text: string; bar: string }> = {
  reorder: { label: "Pesan ulang", text: "text-rust", bar: "bg-rust" },
  expiry: { label: "Kedaluwarsa", text: "text-ochre", bar: "bg-ochre" },
  recount: { label: "Periksa stok", text: "text-slate", bar: "bg-slate" },
};

const WRAP = "mx-auto w-full max-w-[1240px] px-8";

export function Landing({ data }: { data: LandingData }) {
  return (
    <div className="min-h-dvh">
      <a href="#isi" className="btn absolute -top-14 left-3 z-50 h-10 bg-brass px-4 text-ink focus:top-3">
        Lompat ke isi
      </a>
      <Header />
      <main id="isi">
        <Hero data={data} />
        <StatStrip data={data} />
        <TwoApps />
        <Features data={data} />
        <Proof data={data} />
        <HowItWorks />
        <Closing />
      </main>
      <footer className="border-t-[1.5px] border-ink/15">
        <div className={cx(WRAP, "flex h-16 items-center gap-3 text-[13px] text-muted")}>
          <ScriptaLogo size={26} />
          <span>
            Inventa adalah proyek contoh oleh <strong className="text-ink">SCRIPTA Team</strong>. Usaha, orang, nomor, dan angka di
            halaman ini fiktif.
          </span>
          <a href="https://scripta.web.id" target="_blank" rel="noopener noreferrer" className="ml-auto underline underline-offset-2 hover:text-ink">
            scripta.web.id
          </a>
        </div>
      </footer>
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-20">
      <div className="bg-pine text-sheet">
        <div className={cx(WRAP, "flex h-16 items-center gap-8")}>
          <Link href="/" className="flex items-center gap-3">
            <InventaMark size={34} />
            <span className="font-display text-[22px] font-semibold">Inventa</span>
            <span className="rounded-xs border border-sheet/35 px-1.5 font-mono text-[10.5px] uppercase leading-[18px] tracking-[0.08em] text-sheet/80">
              Proyek contoh
            </span>
          </Link>
          <nav aria-label="Bagian halaman" className="flex gap-1 text-[14px] font-semibold text-sheet/85">
            {[
              ["#web-dan-mobile", "Web dan mobile"],
              ["#fitur", "Fitur"],
              ["#coba", "Coba hitung"],
              ["#cara-kerja", "Cara kerja"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="rounded-sm px-3 py-2 hover:bg-white/10 hover:text-sheet">
                {label}
              </a>
            ))}
          </nav>
          <Link href="/app" className={buttonClass("secondary", "md", "ml-auto border-sheet bg-sheet hover:bg-paper")}>
            Buka demo <ArrowRight aria-hidden size={16} strokeWidth={2.5} />
          </Link>
        </div>
      </div>
      <div className="barcode" aria-hidden />
    </header>
  );
}

function Hero({ data }: { data: LandingData }) {
  return (
    <section className={cx(WRAP, "grid grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] items-center gap-14 pb-20 pt-16")}>
      <div>
        <p className="eyebrow">Aplikasi stok untuk toko, kafe, dan apotek</p>
        <h1 className="mt-5 text-[52px] font-bold leading-[1.04] tracking-[-0.02em]">
          Buka aplikasi, langsung tahu apa yang harus dikerjakan hari ini.
        </h1>
        <p className="mt-6 max-w-[540px] text-[17px] leading-[29px] text-muted">
          Aplikasi stok biasa hanya menampilkan angka. Inventa membaca angka itu untukmu: barang mana yang harus dipesan, batch mana
          yang harus ditarik, dan rak mana yang perlu dihitung ulang, diurutkan dari kerugian Rupiah terbesar.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/app" className={buttonClass("primary", "lg")}>
            Buka demo <ArrowRight aria-hidden size={17} strokeWidth={2.5} />
          </Link>
          <a href="#cara-kerja" className={buttonClass("secondary", "lg")}>
            Lihat cara kerjanya
          </a>
        </div>
        <p className="mt-5 text-[13px] leading-5 text-muted">
          Tanpa akun dan tanpa server. Postgres berjalan di browsermu dengan data contoh tiga usaha fiktif.
        </p>
      </div>
      <AppSnapshot data={data} />
    </section>
  );
}

/** A still of the Hari ini screen, rendered from the same numbers the demo computes. */
function AppSnapshot({ data }: { data: LandingData }) {
  return (
    <figure>
      <div className="sheet overflow-hidden">
        <div className="flex h-9 items-center gap-2 bg-pine px-4 text-sheet">
          <InventaMark size={18} />
          <span className="text-[12.5px] font-semibold">Hari ini</span>
          <span className="text-[12px] text-sheet/60">· {data.tenantName}</span>
          <span className="ml-auto font-mono text-[11px] text-sheet/70">{formatDate(data.today, { weekday: true })}</span>
        </div>
        <div className="h-[3px] bg-brass" />
        <div className="flex items-end justify-between border-b-[1.5px] border-ink/15 px-5 pb-4 pt-5">
          <div>
            <p className="font-display text-[26px] font-bold leading-7">{data.tasks.length} hal perlu diurus</p>
            <p className="mt-1 text-[13px] text-muted">Urut dampak Rupiah</p>
          </div>
          <div className="text-right">
            <p className="label-mono">Dipertaruhkan</p>
            <p className="font-display text-[24px] font-bold tabular">{formatRupiah(data.totalImpact)}</p>
          </div>
        </div>
        <ol>
          {data.tasks.slice(0, 4).map((t, i) => {
            const [amount, ...rest] = t.impactLabel.split(" ");
            return (
              <li
                key={t.key}
                className={cx(
                  "relative grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-3 border-b-[1.5px] border-ink/10 px-5 py-3 last:border-b-0",
                  i === 0 && "bg-teal-soft/70",
                )}
              >
                {i === 0 ? <span aria-hidden className={cx("absolute inset-y-0 left-0 w-1", KIND[t.kind].bar)} /> : null}
                <span
                  className={cx(
                    "flex size-7 items-center justify-center rounded-xs border-[1.5px] border-ink font-mono text-[11px]",
                    i === 0 ? "bg-ink text-sheet" : "bg-sheet",
                  )}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0">
                  <span className={cx("stamp", KIND[t.kind].text)}>{KIND[t.kind].label}</span>
                  <span className="mt-1 block truncate font-display text-[16px] font-bold leading-5">{t.title}</span>
                </span>
                <span className="text-right">
                  <span className="block font-display text-[17px] font-bold tabular">{amount}</span>
                  <span className="block text-[11px] text-muted">{rest.join(" ")}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="mt-3 text-[12.5px] text-muted">
        Dihitung dari data contoh {data.tenantName} saat halaman ini dibuat, bukan gambar rekaan.
      </figcaption>
    </figure>
  );
}

function StatStrip({ data }: { data: LandingData }) {
  const stats: [string, string][] = [
    [String(data.counts.tenants), "usaha contoh dengan data terpisah"],
    [formatNumber(data.counts.products), "produk di toko, kafe, dan apotek"],
    [formatNumber(data.counts.movements), `mutasi stok selama ${data.counts.historyDays} hari`],
    [`${data.isolation.passed}/${data.isolation.total}`, "uji isolasi antar-usaha lulus"],
  ];
  return (
    <section aria-label="Angka dari data contoh" className="border-y-[1.5px] border-ink bg-pine text-sheet">
      <dl className={cx(WRAP, "grid grid-cols-4 divide-x-[1.5px] divide-sheet/15")}>
        {stats.map(([value, label]) => (
          <div key={label} className="flex items-center gap-4 px-6 py-7 first:pl-0">
            <dd className="font-display text-[44px] font-bold leading-none text-brass tabular">{value}</dd>
            <dt className="max-w-[150px] text-[13.5px] leading-[18px] text-sheet/85">{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SectionHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="max-w-[720px]">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-4 text-[42px] font-bold leading-[1.06] tracking-[-0.015em]">{title}</h2>
      {children ? <p className="mt-4 text-[16.5px] leading-7 text-muted">{children}</p> : null}
    </div>
  );
}

function Feature({ n, title, body, points, children }: { n: string; title: string; body: string; points: string[]; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] items-center gap-16 border-t-[1.5px] border-ink/15 py-14">
      <div>
        <p className="font-mono text-[13px] text-teal">{n}</p>
        <h3 className="mt-2 text-[30px] font-bold leading-9">{title}</h3>
        <p className="mt-3 text-[16px] leading-7 text-muted">{body}</p>
        <ul className="mt-5 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5 text-[14.5px] leading-6">
              <Check aria-hidden size={18} strokeWidth={2.5} className="mt-[3px] shrink-0 text-teal" />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div>{children}</div>
    </div>
  );
}

function Features({ data }: { data: LandingData }) {
  return (
    <section id="fitur" className={cx(WRAP, "scroll-mt-24 pt-24")}>
      <SectionHead eyebrow="Yang bisa dilakukan" title="Tiga pekerjaan harian yang dibuat lebih cepat.">
        Inventa tidak berusaha punya fitur paling banyak. Ia mengerjakan tiga hal yang paling sering ditunda pemilik usaha kecil, dan
        mengerjakannya dengan teliti.
      </SectionHead>

      <div className="mt-12">
        <Feature
          n="01"
          title="Daftar kerja harian, urut Rupiah"
          body="Setiap pagi Inventa menyusun tugas dari stok, penjualan, dan tanggal kedaluwarsa. Yang paling mahal bila dibiarkan ada di atas, lengkap dengan alasan angkanya."
          points={[
            "Pesan ulang dihitung dari kecepatan jual, waktu tunggu pemasok, dan cadangan.",
            "Batch yang akan kedaluwarsa muncul sebelum terlambat, dengan jumlah yang diperkirakan tidak terjual.",
            "Selisih opname yang berulang memicu tugas hitung ulang.",
          ]}
        >
          <div className="sheet overflow-hidden">
            <div className="flex items-center justify-between border-b-[1.5px] border-ink bg-teal-soft px-5 py-2.5">
              <span className="label-mono text-ink">Rekap hari ini</span>
              <span className="font-mono text-[11px] text-muted">{data.tenantName}</span>
            </div>
            <div className="px-5 py-2">
              {data.byKind.map((row) => (
                <div key={row.kind} className="flex items-baseline gap-2 py-2">
                  <span aria-hidden className={cx("size-2.5 rounded-[2px]", KIND[row.kind].bar)} />
                  <span className="text-[14.5px]">
                    {KIND[row.kind].label} <span className="font-mono text-[12px] text-muted">×{row.count}</span>
                  </span>
                  <span aria-hidden className="mx-1 flex-1 translate-y-[-4px] border-b-2 border-dotted border-ink/25" />
                  <span className="font-mono text-[14px] tabular">{formatRupiah(row.impact)}</span>
                </div>
              ))}
            </div>
            <div className="mx-5 flex items-baseline justify-between border-t-[1.5px] border-ink py-3.5">
              <span className="font-bold">Dipertaruhkan hari ini</span>
              <span className="font-display text-[28px] font-bold tabular">{formatRupiah(data.totalImpact)}</span>
            </div>
          </div>
        </Feature>

        <Feature
          n="02"
          title="Pesanan ke pemasok lewat WhatsApp"
          body="Semua barang yang perlu dipesan dari satu pemasok digabung jadi satu pesan yang sopan dan lengkap. Satu klik membuka WhatsApp dengan draf siap kirim, dan pesanan tercatat sebagai terkirim."
          points={[
            "Jumlah dibulatkan ke satuan beli pemasok, misalnya dus isi 12.",
            "Tanggal kedatangan dihitung dari waktu tunggu pemasok.",
            "Bisa dibatalkan beberapa detik setelah tercatat.",
          ]}
        >
          <div className="sheet overflow-hidden">
            <div className="h-1.5 bg-teal" />
            <div className="border-b-[1.5px] border-ink/15 bg-paper px-5 py-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-teal">Pesanan baru · PO-2026-0042</p>
              <p className="mt-0.5 font-display text-[21px] font-bold">{data.order.supplierName}</p>
            </div>
            <pre className="whitespace-pre-wrap px-5 py-4 font-sans text-[13.5px] leading-[21px]">{data.order.message}</pre>
            <div className="border-t-[1.5px] border-ink/15 px-5 py-3 text-[12.5px] text-muted">
              Nomor pemasok di demo fiktif. WhatsApp hanya membuka draf; pengguna yang menekan kirim.
            </div>
          </div>
        </Feature>

        <Feature
          n="03"
          title="Kartu stok yang bisa ditelusuri"
          body="Angka stok tidak pernah diketik langsung. Setiap perubahan adalah mutasi yang tercatat siapa, kapan, dan alasannya; saldo dihitung dari semua mutasi. Salah catat dibetulkan dengan mutasi koreksi, bukan dihapus."
          points={[
            "Buku besar tambah-saja: baris mutasi tidak bisa diubah, bahkan oleh admin basis data.",
            "Barang keluar mengikuti FEFO: yang kedaluwarsa lebih dulu, keluar lebih dulu.",
            "Klik produk mana pun untuk melihat asal angkanya.",
          ]}
        >
          <div className="sheet overflow-hidden">
            <div className="h-1.5 bg-teal" />
            <div className="flex items-end justify-between border-b-[1.5px] border-ink/15 bg-paper px-5 py-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-teal">Kartu stok · {data.trace.sku}</p>
                <p className="mt-0.5 font-display text-[21px] font-bold">{data.trace.productName}</p>
              </div>
              <p className="text-[13px]">
                Stok <strong className="font-display text-[18px] tabular">{formatNumber(data.trace.onHand)}</strong> {data.trace.unit}
              </p>
            </div>
            <table className="w-full text-[13.5px]">
              <thead>
                <tr className="border-b-[1.5px] border-ink bg-teal-soft">
                  <th className="label-mono px-5 py-2 text-left font-normal">Tanggal</th>
                  <th className="label-mono py-2 text-left font-normal">Mutasi</th>
                  <th className="label-mono py-2 text-right font-normal">Jumlah</th>
                  <th className="label-mono px-5 py-2 text-right font-normal">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {data.trace.rows.map((r, i) => (
                  <tr key={i} className="border-b-[1.5px] border-ink/10 last:border-b-0">
                    <td className="px-5 py-2.5 font-mono text-[12px] text-muted">{formatDate(r.date)}</td>
                    <td className="py-2.5">{r.label}</td>
                    <td className={cx("py-2.5 text-right font-mono tabular", r.delta > 0 && "text-teal")}>
                      {r.delta > 0 ? "+" : ""}
                      {formatNumber(r.delta)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-display text-[16px] font-bold tabular">{formatNumber(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Feature>
      </div>
    </section>
  );
}

function Proof({ data }: { data: LandingData }) {
  return (
    <section id="coba" className="mt-10 scroll-mt-24 border-y-[1.5px] border-ink/15 bg-sheet/60 py-24">
      <div className={WRAP}>
        <SectionHead eyebrow="Coba hitung sendiri" title="Geser stoknya, lihat kapan harus pesan.">
          Ini fungsi prakiraan yang sama dengan yang dipakai aplikasi, berjalan di halaman ini dengan penjualan 28 hari dari data
          contoh. Rata-rata tertimbang (hari terbaru lebih berat) dikalikan faktor hari, lalu stok dijalankan maju hari demi hari
          sampai habis.
        </SectionHead>
        <div className="mt-10">
          <ForecastDemo demo={data.demo} today={data.today} />
        </div>

        <div className="mt-16 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-14">
          <div>
            <h3 className="text-[28px] font-bold leading-8">Data tiap usaha benar-benar terpisah.</h3>
            <p className="mt-3 text-[16px] leading-7 text-muted">
              Isolasi tidak dijaga oleh kode aplikasi saja, tetapi oleh Row-Level Security di Postgres. Uji di samping dijalankan
              terhadap basis data sungguhan setiap kali halaman ini dibuat: tiap usaha mencoba membaca, menulis, dan mengubah data
              usaha lain.
            </p>
            <p className="mt-5 flex items-baseline gap-3">
              <span className="font-display text-[40px] font-bold leading-none text-teal tabular">
                {data.isolation.passed}/{data.isolation.total}
              </span>
              <span className="text-[14px] text-muted">uji lulus, 0 baris bocor</span>
            </p>
          </div>
          <div className="sheet overflow-hidden">
            <table className="w-full text-[13.5px]">
              <caption className="sr-only">Contoh uji isolasi</caption>
              <thead>
                <tr className="border-b-[1.5px] border-ink bg-teal-soft">
                  <th className="label-mono px-5 py-2.5 text-left font-normal">Uji</th>
                  <th className="label-mono py-2.5 text-left font-normal">Pelaku → sasaran</th>
                  <th className="label-mono px-5 py-2.5 text-right font-normal">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {data.isolation.examples.map((c, i) => (
                  <tr key={i} className="border-b-[1.5px] border-ink/10 last:border-b-0">
                    <td className="px-5 py-3 font-bold">{c.name}</td>
                    <td className="py-3 text-muted">
                      {c.acting} → {c.target}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className={cx("stamp", c.passed ? "text-teal" : "text-rust")}>{c.passed ? "Ditolak" : "Bocor"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t-[1.5px] border-ink/15 bg-paper px-5 py-2.5 text-[12.5px] text-muted">
              Menampilkan {data.isolation.examples.length} dari {data.isolation.total} uji. Daftar lengkap ada di
              packages/db/src/isolation.ts.
            </p>
          </div>
        </div>
      </div>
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

function HowItWorks() {
  return (
    <section id="cara-kerja" className={cx(WRAP, "scroll-mt-24 py-24")}>
      <SectionHead eyebrow="Cara kerjanya" title="Dari buku besar sampai daftar kerja.">
        Bagian ini untuk pembaca teknis. Semua yang tampil di aplikasi diturunkan dari satu sumber: buku besar mutasi yang hanya bisa
        ditambah.
      </SectionHead>

      <ol className="mt-12 grid grid-cols-5">
        {PIPELINE.map(([title, body], i) => (
          <li key={title} className="relative pr-6">
            <div className="flex items-center">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xs border-[1.5px] border-ink bg-sheet font-mono text-[12px]">
                {i + 1}
              </span>
              {i < PIPELINE.length - 1 ? <span aria-hidden className="h-[1.5px] flex-1 bg-ink/35" /> : null}
            </div>
            <p className="mt-4 font-display text-[19px] font-bold">{title}</p>
            <p className="mt-1.5 text-[14px] leading-[22px] text-muted">{body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-16 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-14">
        <dl className="space-y-6">
          <div>
            <dt className="font-display text-[20px] font-bold">Tumpukan</dt>
            <dd className="mt-1 text-[15px] leading-6 text-muted">
              Next.js 16, React 19, TypeScript strict, Tailwind CSS 4, Drizzle ORM, PGlite. Logika stok di paket domain terpisah
              yang juga dipakai aplikasi mobile.
            </dd>
          </div>
          <div>
            <dt className="font-display text-[20px] font-bold">Pagar data</dt>
            <dd className="mt-1 text-[15px] leading-6 text-muted">
              Aplikasi masuk sebagai peran tanpa hak melewati RLS. Mutasi dilindungi pemicu dan REVOKE, jadi riwayat tidak bisa
              ditulis ulang.
            </dd>
          </div>
          <div>
            <dt className="font-display text-[20px] font-bold">Uji</dt>
            <dd className="mt-1 text-[15px] leading-6 text-muted">
              Vitest dan uji properti untuk buku besar, FEFO, dan prakiraan; uji basis data untuk isolasi, peran, dan determinisme
              data contoh.
            </dd>
          </div>
        </dl>
        <figure className="overflow-hidden rounded-md border-[1.5px] border-ink">
          <figcaption className="flex items-center justify-between bg-pine px-4 py-2 font-mono text-[11.5px] text-sheet/80">
            <span>migrations/0001_rls_and_ledger_guards.sql</span>
            <span>potongan</span>
          </figcaption>
          <pre className="overflow-x-auto bg-pine-deep px-5 py-4 font-mono text-[12.5px] leading-[21px] text-[#e4efe9]">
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
    <section className={cx(WRAP, "pb-24")}>
      <div className="sheet grid grid-cols-[minmax(0,1fr)_auto] items-center gap-10 px-10 py-10">
        <div className="flex items-start gap-7">
          <ScriptaLogo size={76} />
          <div>
            <p className="eyebrow">Proyek contoh oleh SCRIPTA Team</p>
            <h2 className="mt-4 text-[34px] font-bold leading-10">Punya usaha atau ide aplikasi yang mirip?</h2>
            <p className="mt-3 max-w-[620px] text-[16px] leading-7 text-muted">
              Inventa dibuat untuk menunjukkan cara SCRIPTA Team merancang produk: riset, model data, desain, sampai aplikasi web dan
              mobile. Ceritakan kebutuhanmu, kami bantu mewujudkannya.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <a href="https://scripta.web.id" target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
            Kunjungi scripta.web.id <ArrowUpRight aria-hidden size={17} strokeWidth={2.5} />
          </a>
          <a href="mailto:works.scripta@gmail.com?subject=Project%20sejenis%20Inventa" className={buttonClass("secondary", "lg")}>
            <Mail aria-hidden size={16} strokeWidth={2.25} /> Hubungi kami
          </a>
        </div>
      </div>
    </section>
  );
}

const SHOTS = [
  { src: "/shots/mobile-hari-ini.webp", title: "Hari ini", body: "Tugas yang sama dengan web, urut nilai Rupiah." },
  { src: "/shots/mobile-terima-barang.webp", title: "Terima barang", body: "Centang barang yang datang, stok bertambah." },
  { src: "/shots/mobile-opname.webp", title: "Opname", body: "Hitung buta dengan pemindai barcode." },
];

function TwoApps() {
  return (
    <section id="web-dan-mobile" className={cx(WRAP, "scroll-mt-24 pt-24")}>
      <SectionHead eyebrow="Web dan mobile" title="Pemilik di meja, staf di gudang.">
        Inventa terdiri dari dua aplikasi yang membaca buku stok yang sama. Web untuk memutuskan, ponsel untuk mencatat. Istilah,
        status, dan warnanya sama persis, jadi tidak ada yang perlu belajar dua kali.
      </SectionHead>

      <div className="mt-12 grid grid-cols-[minmax(0,0.78fr)_minmax(0,1fr)] items-start gap-14">
        <div className="space-y-4">
          <Role
            icon={Monitor}
            name="Aplikasi web"
            who="Pemilik dan manajer, di laptop"
            items={["Daftar kerja Hari ini dan rekap kerugian", "Stok, sisa hari, dan kartu stok tiap produk", "Pesanan ke pemasok lewat draf WhatsApp"]}
          />
          <Role
            icon={Smartphone}
            name="Aplikasi mobile"
            who="Staf gudang, di ponsel Android dan iOS"
            items={["Terima barang dari pesanan pemasok", "Catat barang masuk dan keluar dengan alasan", "Opname dengan kamera, tetap jalan tanpa sinyal"]}
          />
          <p className="rounded-md border-[1.5px] border-ink/15 bg-sheet px-4 py-3 text-[13.5px] leading-[21px] text-muted">
            Di produk sungguhan keduanya menulis ke satu Postgres, jadi barang yang diterima di ponsel langsung tampil di web. Di demo
            ini tiap perangkat memegang salinan data contoh sendiri.
          </p>
        </div>

        <ul className="grid grid-cols-3 gap-5">
          {SHOTS.map((shot) => (
            <li key={shot.src}>
              <div className="overflow-hidden rounded-[22px] border-[1.5px] border-ink bg-ink p-[5px]">
                <Image
                  src={shot.src}
                  alt={`Layar ${shot.title} di aplikasi mobile Inventa`}
                  width={540}
                  height={1200}
                  className="h-auto w-full rounded-[17px]"
                />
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

function Role({ icon: Icon, name, who, items }: { icon: typeof Monitor; name: string; who: string; items: string[] }) {
  return (
    <div className="sheet p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-sm bg-pine text-sheet">
          <Icon aria-hidden size={18} strokeWidth={2.2} />
        </span>
        <span>
          <span className="block text-[17px] font-bold leading-5">{name}</span>
          <span className="block text-[13px] text-muted">{who}</span>
        </span>
      </div>
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[14.5px] leading-6">
            <Check aria-hidden size={17} strokeWidth={2.5} className="mt-[3px] shrink-0 text-teal" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
