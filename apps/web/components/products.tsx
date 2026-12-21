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
import { EmptyState, ErrorState, Eyebrow, Kbd, Skeleton, cx } from "./ui";

type SortKey = "name" | "onHand" | "daysLeft" | "stockValue";
type Status = "all" | "reorder" | "ordered" | "ok";

const COLUMNS: { key: SortKey | null; label: string; align: "left" | "right"; width: string }[] = [
  { key: "name", label: "Produk", align: "left", width: "minmax(250px,2.2fr)" },
  { key: null, label: "Kategori", align: "left", width: "minmax(120px,1fr)" },
  { key: "onHand", label: "Stok", align: "right", width: "116px" },
  { key: "daysLeft", label: "Sisa hari", align: "left", width: "196px" },
  { key: null, label: "Pesan sebelum", align: "left", width: "140px" },
  { key: null, label: "Pemasok", align: "left", width: "minmax(150px,1.2fr)" },
  { key: "stockValue", label: "Nilai stok", align: "right", width: "130px" },
];
const GRID = COLUMNS.map((c) => c.width).join(" ");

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
  const { today } = useTenant();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "daysLeft", dir: 1 });
  const [openId, setOpenId] = useState<string | null>(null);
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

  return (
    <MotionConfig reducedMotion="user">
      <section className="flex items-end justify-between gap-12">
        <div>
          <Eyebrow>Produk · {formatNumber(v.products.length)} aktif</Eyebrow>
          <h1 className="mt-4 text-[40px] font-bold leading-[1.08] tracking-[-0.015em]">
            {counts.reorder === 0 ? (
              <>
                Semua stok aman.
              </>
            ) : (
              <>
                {counts.reorder} produk perlu dipesan.
              </>
            )}
          </h1>
          <p className="mt-4 max-w-[640px] text-[16px] leading-7 text-muted">
            Diurutkan dari yang paling cepat habis. Klik satu baris untuk membuka kartu stoknya: setiap angka bisa ditelusuri ke
            mutasi yang membentuknya.
          </p>
        </div>
      </section>

      <div className="mt-9 flex items-center gap-4">
        <div role="group" aria-label="Saring menurut status" className="flex rounded-md border-[1.5px] border-ink bg-sheet p-1 ">
          {(Object.keys(STATUS_LABEL) as Status[]).map((s) => {
            const active = status === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(s)}
                className={cx(
                  "flex h-8 items-center gap-2 rounded-sm px-3 text-[13px] font-bold transition-colors duration-150",
                  active ? "bg-ink text-sheet" : "text-muted hover:bg-teal-soft hover:text-ink",
                )}
              >
                {s === "reorder" ? <span aria-hidden className="size-2 rounded-[2px] bg-rust" /> : null}
                {s === "ordered" ? <span aria-hidden className="size-2 rounded-[2px] bg-teal-bright" /> : null}
                {STATUS_LABEL[s]}
                <span className={cx("font-mono text-[11px] tabular", active ? "text-sheet/75" : "text-faint")}>{counts[s]}</span>
              </button>
            );
          })}
        </div>

        <label className="ml-auto flex h-11 w-[340px] items-center gap-2.5 rounded-md border-[1.5px] border-ink bg-sheet px-3  focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brass">
          <Search aria-hidden size={16} strokeWidth={2.25} className="text-muted" />
          <span className="sr-only">Cari produk</span>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Nama, SKU, atau barcode"
            className="h-full flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
          />
          {query ? (
            <button type="button" aria-label="Kosongkan pencarian" onClick={() => setQuery("")} className="text-muted hover:text-ink">
              <X size={16} strokeWidth={2.5} />
            </button>
          ) : (
            <Kbd>/</Kbd>
          )}
        </label>
      </div>

      <div role="table" aria-label="Daftar produk" aria-rowcount={rows.length} className="sheet mt-5 overflow-hidden text-[13.5px]">
        <div role="row" className="grid h-11 items-center border-b-[1.5px] border-ink bg-teal-soft px-5" style={{ gridTemplateColumns: GRID }}>
          {COLUMNS.map((c, i) => {
            const active = c.key !== null && sort.key === c.key;
            return (
              <div
                key={c.label}
                role="columnheader"
                aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                className={cx("px-3", i === 0 && "pl-0", i === COLUMNS.length - 1 && "pr-0", c.align === "right" && "text-right")}
              >
                {c.key ? (
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ key: c.key!, dir: s.key === c.key ? ((-s.dir) as 1 | -1) : 1 }))}
                    className={cx("label-mono inline-flex items-center gap-1 whitespace-nowrap hover:text-ink", active && "text-ink")}
                  >
                    {c.label}
                    {active ? sort.dir === 1 ? <ArrowUp size={12} strokeWidth={2.5} /> : <ArrowDown size={12} strokeWidth={2.5} /> : null}
                  </button>
                ) : (
                  <span className="label-mono whitespace-nowrap">{c.label}</span>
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
          rows.map((p) => (
            <button
              key={p.id}
              type="button"
              role="row"
              onClick={() => setOpenId(p.id)}
              className={cx(
                "grid h-[60px] w-full items-center border-b-[1.5px] border-ink/12 px-5 text-left transition-colors duration-100 hover:bg-teal-soft/50",
                openId === p.id && "bg-teal-soft/70",
              )}
              style={{ gridTemplateColumns: GRID }}
            >
              <span role="cell" className="min-w-0 pr-3">
                <span className="block truncate font-bold">{p.name}</span>
                <span className="block font-mono text-[11px] text-muted">{p.sku}</span>
              </span>
              <span role="cell" className="truncate px-3 text-muted">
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
                {p.supplierName ?? "—"}
              </span>
              <span role="cell" className="pl-3 text-right font-mono text-[13px] tabular">
                {formatRupiah(p.stockValue)}
              </span>
            </button>
          ))
        )}

        {rows.length > 0 ? (
          <div className="flex items-baseline justify-between bg-paper px-5 py-3.5">
            <span className="text-[13.5px]">
              <strong>Nilai stok</strong> <span className="text-muted">dari {rows.length} produk yang tampil, dihitung dengan harga modal rata-rata</span>
            </span>
            <span className="tally font-display text-[22px] font-bold tabular">{formatRupiah(shownValue)}</span>
          </div>
        ) : null}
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
      <span className="relative h-3 w-[88px] overflow-hidden rounded-[2px] border-[1.5px] border-ink bg-sheet" aria-hidden>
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
  if (!by) return <span className="text-faint">—</span>;
  const days = daysBetween(today, by);
  if (days < 0) return <span className="stamp text-rust">Lewat {-days} hari</span>;
  if (days === 0) return <span className="stamp text-rust">Hari ini</span>;
  return <span className="tabular text-muted">{formatDate(by)}</span>;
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
  return { rows: result.rows.slice(0, 80), total: result.rows.length };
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

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
        className="fixed bottom-4 right-4 top-4 z-40 flex w-[600px] flex-col overflow-hidden rounded-md border-[1.5px] border-ink bg-sheet shadow-[var(--shadow-ink-lg)]"
      >
        <header className="border-b-[1.5px] border-ink/15 border-t-[6px] border-t-teal bg-paper px-6 pb-5 pt-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-teal">
                Kartu stok · {product.sku} · {product.categoryName}
              </p>
              <h2 id="ledger-title" className="mt-1 text-[28px] font-bold leading-8">
                {product.name}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup kartu stok"
              className="rounded-sm border-[1.5px] border-ink/30 p-1.5 text-ink hover:bg-sheet"
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        <dl className="grid grid-cols-4 divide-x-[1.5px] divide-ink/10 border-b-[1.5px] border-ink">
          <DrawerStat label="Stok sekarang" value={`${formatNumber(product.onHand)} ${product.baseUnit}`} strong />
          <DrawerStat label="Terjual / hari" value={formatNumber(f.avgDailyDemand)} />
          <DrawerStat label="Sisa hari" value={f.daysLeft === null ? "—" : formatNumber(f.daysLeft)} />
          <DrawerStat label="Pesan sebelum" value={f.reorderBy ? formatDate(f.reorderBy) : "—"} />
        </dl>
        <p className="border-b-[1.5px] border-ink/12 bg-paper px-6 py-3 text-[13px] leading-5 text-muted">
          Angka stok tidak pernah diketik langsung. <strong className="text-ink">{formatNumber(product.onHand)} {product.baseUnit}</strong>{" "}
          adalah jumlah semua mutasi di bawah
          {trace.status === "ready" ? ` (${formatNumber(trace.data.total)} mutasi)` : ""}. Keyakinan prakiraan{" "}
          {{ low: "rendah", medium: "sedang", high: "tinggi" }[f.confidence]}.
        </p>

        <div className="flex-1 overflow-y-auto">
          <div className="sticky top-0 grid grid-cols-[96px_1fr_76px_76px] border-b-[1.5px] border-ink bg-teal-soft px-6 py-2">
            <span className="label-mono">Tanggal</span>
            <span className="label-mono">Mutasi</span>
            <span className="label-mono text-right">Jumlah</span>
            <span className="label-mono text-right">Saldo</span>
          </div>
          {trace.status === "loading" ? (
            <div className="space-y-3 px-6 py-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : trace.status === "error" ? (
            <div className="p-6">
              <ErrorState title="Riwayat tidak bisa dimuat" error={trace.error} onRetry={trace.reload} />
            </div>
          ) : (
            <ol>
              {trace.data.rows.map((r) => {
                const delta = Number(r.delta);
                const kind = movementLabel(r);
                return (
                  <li
                    key={r.id}
                    className="grid grid-cols-[96px_1fr_76px_76px] items-center border-b-[1.5px] border-ink/10 px-6 py-2.5 text-[13.5px]"
                  >
                    <span className="font-mono text-[11.5px] text-muted">{formatDate(r.occurred_at.slice(0, 10))}</span>
                    <span className="min-w-0 pr-3">
                      <span className={cx("stamp scale-95 origin-left", kind.tone)}>{kind.label}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted">
                        {r.actor}
                        {r.reference ? ` · ${r.reference}` : ""}
                        {r.note ? ` · ${r.note}` : ""}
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
              {trace.data.total > trace.data.rows.length ? (
                <li className="px-6 py-4 text-[12.5px] text-muted">
                  {formatNumber(trace.data.total - trace.data.rows.length)} mutasi lebih lama tidak ditampilkan.
                </li>
              ) : null}
            </ol>
          )}
        </div>
      </motion.section>
    </>
  );
}

function DrawerStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("px-4 py-3", strong && "bg-brass/25")}>
      <dt className="label-mono text-[10px]">{label}</dt>
      <dd className="mt-0.5 font-display text-[19px] font-bold tabular">{value}</dd>
    </div>
  );
}

function ProductsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat produk">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="mt-5 h-12 w-[520px]" />
      <Skeleton className="mt-4 h-5 w-[560px]" />
      <div className="mt-9 flex justify-between">
        <Skeleton className="h-11 w-[460px]" />
        <Skeleton className="h-11 w-[340px]" />
      </div>
      <div className="mt-5 rounded-md border-[1.5px] border-ink/15">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex h-[60px] items-center gap-6 border-b-[1.5px] border-ink/10 px-5">
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="ml-auto h-3 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
