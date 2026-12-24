"use client";

import { type ProductRow, type Tx } from "@inventa/db";
import { daysBetween, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { sql } from "drizzle-orm";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTenantQuery } from "@/lib/data";
import { useTenant } from "@/lib/tenant";
import { APP_WRAP, CartonGauge, PAGE_SIZE, PageBand, Pager, countWord } from "./stockroom";
import { EmptyState, ErrorState, Kbd, Skeleton, cx } from "./ui";

type SortKey = "name" | "onHand" | "daysLeft" | "stockValue";
type Status = "all" | "reorder" | "ordered" | "ok";

const COLUMNS: { key: SortKey | null; label: string; align: "left" | "right"; width: string }[] = [
  { key: "name", label: "Produk", align: "left", width: "minmax(240px,2.4fr)" },
  { key: null, label: "Kategori", align: "left", width: "minmax(120px,1fr)" },
  { key: "onHand", label: "Stok", align: "right", width: "104px" },
  { key: "daysLeft", label: "Sisa hari", align: "left", width: "180px" },
  { key: null, label: "Pesan sebelum", align: "left", width: "124px" },
  { key: null, label: "Pemasok", align: "left", width: "minmax(130px,1.2fr)" },
  { key: "stockValue", label: "Nilai stok", align: "right", width: "120px" },
];
// Below 1280 the category column folds into the product cell so the table fits 1024 without scrolling.
const GRID_STYLE = {
  "--grid-wide": COLUMNS.map((c) => c.width).join(" "),
  "--grid-narrow": COLUMNS.filter((c) => c.label !== "Kategori").map((c) => c.width).join(" "),
} as React.CSSProperties;
const GRID_CLASS = "[grid-template-columns:var(--grid-narrow)] xl:[grid-template-columns:var(--grid-wide)]";

function statusOf(p: ProductRow, today: string): Exclude<Status, "all"> {
  if (p.onOrder > 0) return "ordered";
  if (p.forecast.reorderBy !== null && p.forecast.reorderBy <= today) return "reorder";
  return "ok";
}

const STATUS_LABEL: Record<Status, string> = {
  all: "Semua",
  reorder: "Perlu dipesan",
  ordered: "Dalam pesanan",
  ok: "Aman",
};

export function ProductsScreen() {
  const { today, tenant } = useTenant();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "daysLeft", dir: 1 });
  const [openId, setOpenId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (params.get("cari")) searchRef.current?.focus();
  }, [params]);

  const view = today.status === "ready" ? today.data : null;
  const rows = useMemo(() => {
    if (!view) return [];
    const q = query.trim().toLowerCase();
    const filtered = view.products.filter(
      (p) =>
        (status === "all" || statusOf(p, view.today) === status) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode ?? "").includes(q)),
    );
    const value = (p: ProductRow): number | string => {
      if (sort.key === "name") return p.name;
      if (sort.key === "daysLeft") return p.forecast.daysLeft ?? Number.POSITIVE_INFINITY;
      return p[sort.key];
    };
    return [...filtered].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string, "id") : (va as number) - (vb as number);
      return cmp * sort.dir || a.name.localeCompare(b.name, "id");
    });
  }, [view, query, sort, status]);

  if (today.status !== "ready") return <ProductsSkeleton />;
  const v = today.data;
  const open = v.products.find((p) => p.id === openId) ?? null;
  const counts: Record<Status, number> = { all: v.products.length, reorder: 0, ordered: 0, ok: 0 };
  for (const p of v.products) counts[statusOf(p, v.today)]++;
  const shownValue = rows.reduce((s, p) => s + p.stockValue, 0);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const shown = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  return (
    <MotionConfig reducedMotion="user">
      <PageBand
        title={
          counts.reorder === 0
            ? `Semua ${formatNumber(v.products.length)} produk ${tenant.name} aman.`
            : `${countWord(counts.reorder)} dari ${formatNumber(v.products.length)} produk perlu dipesan.`
        }
        lede="Diurutkan dari yang paling cepat habis. Buka satu baris untuk melihat kartu stoknya: setiap angka bisa ditelusuri ke mutasi yang membentuknya."
        aside={
          <>
            Nilai stok seluruhnya
            <span className="block font-display text-[24px] font-bold leading-8 text-cream tabular">{formatRupiah(v.stockValue)}</span>
            dengan harga modal rata-rata
          </>
        }
      />

      <div className={cx(APP_WRAP, "pt-7")}>
        <div className="flex flex-wrap items-center gap-4">
          <div role="group" aria-label="Saring menurut status" className="flex flex-wrap gap-x-1">
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => {
              const active = status === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => (setStatus(s), setPage(0))}
                  className={cx(
                    "flex h-11 items-center gap-1.5 border-b-2 px-2.5 text-[14px] transition-colors duration-150 md:h-10",
                    active ? "border-ink font-bold text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {STATUS_LABEL[s]}
                  <span className={cx("font-mono text-[12px] tabular", s === "reorder" ? "text-rust" : s === "ordered" ? "text-teal" : "text-faint")}>
                    {counts[s]}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="flex h-11 w-full items-center md:ml-auto md:w-[340px] gap-2.5 rounded-xs border border-ink/30 bg-sheet px-3 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brass">
            <Search aria-hidden size={16} strokeWidth={2.25} className="text-muted" />
            <span className="sr-only">Cari produk</span>
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => (setQuery(e.target.value), setPage(0))}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder="Nama, SKU, atau barcode"
              className="h-full flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
            />
            {query ? (
              <button type="button" aria-label="Kosongkan pencarian" onClick={() => setQuery("")} className="text-muted hover:text-ink">
                <X size={16} strokeWidth={2.5} />
              </button>
            ) : (
              <Kbd className="max-md:hidden">/</Kbd>
            )}
          </label>
        </div>

        {/* Phones: one card per product, same five-per-page paging as the table. */}
        <div className="sheet mt-4 overflow-hidden md:hidden">
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="Tidak ada produk yang cocok"
                body={query ? `Tidak ada nama, SKU, atau barcode yang mengandung “${query}”.` : "Tidak ada produk dengan status ini."}
              />
            </div>
          ) : (
            <ul aria-label="Daftar produk">
              {shown.map((p) => (
                <li key={p.id} className="border-b border-line-soft">
                  <button type="button" onClick={() => setOpenId(p.id)} className="flex h-[112px] w-full items-center gap-3 px-4 text-left active:bg-paper/60">
                    <CartonGauge product={{ onHand: p.onHand, daysLeft: p.forecast.daysLeft }} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] font-bold">{p.name}</span>
                      <span className="block truncate font-mono text-[11px] text-muted">
                        {p.sku}
                        <span className="font-sans">, {p.categoryName}</span>
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-3">
                        <DaysLeft product={p} />
                        <ReorderBy product={p} today={v.today} />
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={cx("block font-display text-[18px] font-bold tabular", p.onHand <= 0 && "text-rust")}>{formatNumber(p.onHand)}</span>
                      <span className="block text-[12px] text-muted">{p.baseUnit}</span>
                    </span>
                  </button>
                </li>
              ))}
              {Array.from({ length: rows.length > PAGE_SIZE ? PAGE_SIZE - shown.length : 0 }, (_, i) => (
                <li key={`pad-${i}`} aria-hidden className="h-[112px] border-b border-line-soft" />
              ))}
            </ul>
          )}
          {rows.length > 0 ? (
            <>
              <div className="flex items-baseline justify-between gap-3 bg-paper/50 px-4 py-3">
                <span className="text-[13px] text-muted">Nilai stok {rows.length} produk</span>
                <span className="font-display text-[19px] font-bold tabular">{formatRupiah(shownValue)}</span>
              </div>
              <Pager page={safePage} total={rows.length} noun="produk" onPage={setPage} />
            </>
          ) : null}
        </div>

        <div role="table" aria-label="Daftar produk" aria-rowcount={rows.length} className="sheet mt-4 hidden overflow-x-auto text-[13.5px] md:block">
          <div className="min-w-[880px]">
            <div role="row" className={cx("grid h-11 items-center border-b border-line bg-paper/60 px-5", GRID_CLASS)} style={GRID_STYLE}>
              {COLUMNS.map((c, i) => {
                const active = c.key !== null && sort.key === c.key;
                return (
                  <div
                    key={c.label}
                    role="columnheader"
                    aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                    className={cx("px-3", i === 0 && "pl-0", i === COLUMNS.length - 1 && "pr-0", c.align === "right" && "text-right", c.label === "Kategori" && "max-xl:hidden")}
                  >
                    {c.key ? (
                      <button
                        type="button"
                        onClick={() => (setSort((s) => ({ key: c.key!, dir: s.key === c.key ? ((-s.dir) as 1 | -1) : 1 })), setPage(0))}
                        className={cx("inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold hover:text-ink", active ? "text-ink" : "text-muted")}
                      >
                        {c.label}
                        {active ? sort.dir === 1 ? <ArrowUp size={12} strokeWidth={2.5} /> : <ArrowDown size={12} strokeWidth={2.5} /> : null}
                      </button>
                    ) : (
                      <span className="whitespace-nowrap text-[12.5px] font-semibold text-muted">{c.label}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {rows.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="Tidak ada produk yang cocok"
                  body={query ? `Tidak ada nama, SKU, atau barcode yang mengandung “${query}”.` : "Tidak ada produk dengan status ini."}
                />
              </div>
            ) : (
              <>
                {shown.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="row"
                    onClick={() => setOpenId(p.id)}
                    className={cx(
                      "grid h-[72px] w-full items-center border-b border-line-soft px-5 text-left transition-colors duration-100 hover:bg-paper/50",
                      GRID_CLASS,
                      openId === p.id && "bg-[#f6efe1]",
                    )}
                    style={GRID_STYLE}
                  >
                    <span role="cell" className="flex min-w-0 items-center gap-3 pr-3">
                      <CartonGauge product={{ onHand: p.onHand, daysLeft: p.forecast.daysLeft }} className="shrink-0" />
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{p.name}</span>
                        <span className="block truncate font-mono text-[11px] text-muted">
                          {p.sku}
                          <span className="font-sans xl:hidden">, {p.categoryName}</span>
                        </span>
                      </span>
                    </span>
                    <span role="cell" className="truncate px-3 text-muted max-xl:hidden">
                      {p.categoryName}
                    </span>
                    <span role="cell" className="px-3 text-right tabular">
                      <span className={cx("font-display text-[16px] font-bold", p.onHand <= 0 && "text-rust")}>{formatNumber(p.onHand)}</span>{" "}
                      <span className="text-muted">{p.baseUnit}</span>
                    </span>
                    <span role="cell" className="px-3">
                      <DaysLeft product={p} />
                    </span>
                    <span role="cell" className="px-3">
                      <ReorderBy product={p} today={v.today} />
                    </span>
                    <span role="cell" className="truncate px-3 text-muted">
                      {p.supplierName ?? "Belum diatur"}
                    </span>
                    <span role="cell" className="pl-3 text-right font-mono text-[13px] tabular">
                      {formatRupiah(p.stockValue)}
                    </span>
                  </button>
                ))}
                {Array.from({ length: rows.length > PAGE_SIZE ? PAGE_SIZE - shown.length : 0 }, (_, i) => (
                  <div key={`pad-${i}`} aria-hidden className="h-[72px] border-b border-line-soft" />
                ))}
              </>
            )}
          </div>

          {rows.length > 0 ? (
            <>
              <div className="flex min-w-[880px] items-baseline justify-between bg-paper/50 px-5 py-3.5">
                <span className="text-[13.5px]">
                  <strong>Nilai stok</strong> <span className="text-muted">dari {rows.length} produk yang tersaring, dengan harga modal rata-rata</span>
                </span>
                <span className="font-display text-[22px] font-bold tabular">{formatRupiah(shownValue)}</span>
              </div>
              <Pager page={safePage} total={rows.length} noun="produk" onPage={setPage} />
            </>
          ) : null}
        </div>
      </div>

      <AnimatePresence>{open ? <LedgerDrawer key={open.id} product={open} onClose={() => setOpenId(null)} /> : null}</AnimatePresence>
    </MotionConfig>
  );
}

function urgency(p: ProductRow): "out" | "late" | "soon" | "ok" | "none" {
  const d = p.forecast.daysLeft;
  if (d === null) return "none";
  if (d <= 0) return "out";
  if (d <= p.leadTimeDays + p.safetyDays) return "late";
  if (d <= p.leadTimeDays + p.safetyDays + 7) return "soon";
  return "ok";
}

function DaysLeft({ product }: { product: ProductRow }) {
  const d = product.forecast.daysLeft;
  const level = urgency(product);
  if (d === null) return <span className="text-muted">Tidak bergerak</span>;
  const width = Math.min(1, d / 30) * 100;
  const red = level === "out" || level === "late";
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap">
      <span className="relative h-2.5 w-[88px] overflow-hidden rounded-[2px] bg-[#e4ddcc]" aria-hidden>
        <span
          className={cx("absolute inset-y-0 left-0", red ? "bg-rust" : level === "soon" ? "bg-brass" : "bg-teal")}
          style={{ width: `${level === "out" ? 0 : Math.max(width, 6)}%` }}
        />
      </span>
      <span className={cx("tabular", red ? "font-bold text-rust" : "text-ink")}>{level === "out" ? "Habis" : `${formatNumber(d)} hari`}</span>
    </span>
  );
}

function ReorderBy({ product, today }: { product: ProductRow; today: string }) {
  const by = product.forecast.reorderBy;
  if (product.onOrder > 0) return <span className="stamp text-teal">Dipesan</span>;
  if (!by) return <span className="text-faint">Belum perlu</span>;
  const days = daysBetween(today, by);
  if (days < 0) return <span className="stamp text-rust">Lewat {-days} hari</span>;
  if (days === 0) return <span className="stamp text-rust">Hari ini</span>;
  return <span className="whitespace-nowrap tabular text-muted">{formatDate(by)}</span>;
}

interface TraceRow {
  [key: string]: unknown;
  id: string;
  occurred_at: string;
  type: "receipt" | "issue" | "adjustment" | "transfer" | "stocktake" | "reversal";
  issue_reason: "sale" | "usage" | "damaged" | "expired" | null;
  reference: string | null;
  note: string | null;
  actor: string;
  delta: string;
  balance: string;
}

async function loadTrace(tx: Tx, productId: string): Promise<{ rows: TraceRow[]; total: number }> {
  const result = await tx.execute<TraceRow>(sql`
    WITH m AS (
      SELECT mv.id, mv.occurred_at, mv.type, mv.issue_reason, mv.reference, mv.note, u.name AS actor, sum(l.qty_delta) AS delta
      FROM movement_lines l
      JOIN movements mv ON mv.id = l.movement_id
      JOIN users u ON u.id = mv.created_by
      WHERE l.product_id = ${productId}
      GROUP BY mv.id, u.name
    )
    SELECT id, occurred_at::text, type, issue_reason, reference, note, actor, delta,
           sum(delta) OVER (ORDER BY occurred_at, id) AS balance
    FROM m ORDER BY occurred_at DESC, id DESC`);
  return { rows: result.rows, total: result.rows.length };
}

function movementLabel(r: TraceRow): { label: string; tone: string } {
  if (r.type === "issue") {
    if (r.issue_reason === "expired") return { label: "Kedaluwarsa", tone: "text-rust" };
    if (r.issue_reason === "damaged") return { label: "Rusak", tone: "text-rust" };
    if (r.issue_reason === "usage") return { label: "Pemakaian", tone: "text-ink" };
    return { label: "Penjualan", tone: "text-ink" };
  }
  return {
    receipt: { label: "Masuk", tone: "text-teal" },
    adjustment: { label: "Penyesuaian", tone: "text-ochre" },
    transfer: { label: "Pindah", tone: "text-slate" },
    stocktake: { label: "Opname", tone: "text-slate" },
    reversal: { label: "Koreksi", tone: "text-ochre" },
  }[r.type] ?? { label: r.type, tone: "text-ink" };
}

/** The stock card: every movement of one product, newest first, with the running balance. */
function LedgerDrawer({ product, onClose }: { product: ProductRow; onClose: () => void }) {
  const { tenant } = useTenant();
  const trace = useTenantQuery(tenant.id, (tx) => loadTrace(tx, product.id), [product.id]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const f = product.forecast;
  return (
    <>
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="fixed inset-0 z-30 bg-ink/35"
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="ledger-title"
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed bottom-4 right-4 top-4 z-40 flex w-[600px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-sm bg-receipt shadow-[0_24px_60px_-20px_#0a1f1b99] max-md:inset-x-0 max-md:bottom-0 max-md:top-[6dvh] max-md:w-full max-md:max-w-none max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]"
      >
        <header className="wall px-5 pb-5 pt-5 text-cream sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-hand text-[18px] font-bold text-price">Kartu stok {product.sku}</p>
              <h2 id="ledger-title" className="mt-0.5 text-[28px] font-bold leading-8 text-cream">
                {product.name}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup kartu stok"
              className="flex size-11 items-center justify-center rounded-xs border border-cream/40 text-cream hover:bg-white/10"
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        <dl className="grid grid-cols-2 border-b border-line sm:grid-cols-4 sm:divide-x sm:divide-line [&>div]:max-sm:border-b [&>div]:max-sm:border-line-soft">
          <DrawerStat label="Stok sekarang" value={`${formatNumber(product.onHand)} ${product.baseUnit}`} strong />
          <DrawerStat label="Terjual / hari" value={formatNumber(f.avgDailyDemand)} />
          <DrawerStat label="Sisa hari" value={f.daysLeft === null ? "—" : formatNumber(f.daysLeft)} />
          <DrawerStat label="Pesan sebelum" value={f.reorderBy ? formatDate(f.reorderBy) : "—"} />
        </dl>
        <p className="border-b border-line bg-paper/60 px-6 py-3 text-[13px] leading-5 text-muted">
          Angka stok tidak pernah diketik langsung. <strong className="text-ink">{formatNumber(product.onHand)} {product.baseUnit}</strong>{" "}
          adalah jumlah semua mutasi di bawah
          {trace.status === "ready" ? ` (${formatNumber(trace.data.total)} mutasi)` : ""}. Keyakinan prakiraan{" "}
          {{ low: "rendah", medium: "sedang", high: "tinggi" }[f.confidence]}.
        </p>

        <div className="flex flex-1 flex-col overflow-y-auto">
          <div className="sticky top-0 grid grid-cols-[56px_1fr_52px_52px] border-b border-ink/40 bg-receipt px-4 sm:grid-cols-[96px_1fr_76px_76px] sm:px-6 py-2 text-[12.5px] font-semibold text-muted">
            <span>Tanggal</span>
            <span>Mutasi</span>
            <span className="text-right">Jumlah</span>
            <span className="text-right">Saldo</span>
          </div>
          {trace.status === "loading" ? (
            <div className="space-y-3 px-6 py-4">
              {Array.from({ length: PAGE_SIZE }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : trace.status === "error" ? (
            <div className="p-6">
              <ErrorState title="Riwayat tidak bisa dimuat" error={trace.error} onRetry={trace.reload} />
            </div>
          ) : (
            <>
            <ol className="flex-1">
              {trace.data.rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE).map((r) => {
                const delta = Number(r.delta);
                const kind = movementLabel(r);
                return (
                  <li
                    key={r.id}
                    className="grid h-[64px] grid-cols-[56px_1fr_52px_52px] items-center border-b border-dashed border-[#d9d1bd] px-4 text-[13.5px] sm:grid-cols-[96px_1fr_76px_76px] sm:px-6"
                  >
                    <span className="font-mono text-[11.5px] text-muted">
                      <span className="sm:hidden">{formatDate(r.occurred_at.slice(0, 10)).replace(/ \d{4}$/, "")}</span>
                      <span className="max-sm:hidden">{formatDate(r.occurred_at.slice(0, 10))}</span>
                    </span>
                    <span className="min-w-0 pr-3">
                      <span className={cx("stamp scale-95 origin-left", kind.tone)}>{kind.label}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted">
                        {[r.actor, r.reference, r.note].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <span className={cx("text-right font-mono tabular", delta > 0 ? "font-medium text-teal" : "text-ink")}>
                      {delta > 0 ? "+" : ""}
                      {formatNumber(delta)}
                    </span>
                    <span className="text-right font-display text-[16px] font-bold tabular">{formatNumber(Number(r.balance))}</span>
                  </li>
                );
              })}
            </ol>
            <Pager page={page} total={trace.data.total} noun="mutasi" onPage={setPage} />
            </>
          )}
        </div>
      </motion.section>
    </>
  );
}

function DrawerStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("px-4 py-3", strong && "bg-price/30")}>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 font-display text-[19px] font-bold tabular">{value}</dd>
    </div>
  );
}

function ProductsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat produk">
      <div className="wall">
        <div className={cx(APP_WRAP, "space-y-3 pb-6 pt-7")}>
          <div className="h-10 w-[560px] max-w-full rounded-xs bg-white/10" />
          <div className="h-5 w-[640px] max-w-full rounded-xs bg-white/10" />
        </div>
        <div className="h-[26px] bg-steel" />
      </div>
      <div className={cx(APP_WRAP, "pt-7")}>
        <div className="flex justify-between">
          <Skeleton className="h-10 w-[420px]" />
          <Skeleton className="h-11 w-[340px]" />
        </div>
        <div className="sheet mt-4">
          <div className="h-11 border-b border-line" />
          {Array.from({ length: PAGE_SIZE }, (_, i) => (
            <div key={i} className="flex h-[72px] items-center gap-4 border-b border-line-soft px-5">
              <Skeleton className="h-[44px] w-[46px]" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="ml-auto h-3 w-40" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
