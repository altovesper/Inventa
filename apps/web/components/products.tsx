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

const COLUMNS: { key: SortKey | null; label: string; align: "left" | "right"; width: string }[] = [
  { key: "name", label: "Produk", align: "left", width: "minmax(260px,2.2fr)" },
  { key: null, label: "Kategori", align: "left", width: "minmax(120px,1fr)" },
  { key: "onHand", label: "Stok", align: "right", width: "110px" },
  { key: "daysLeft", label: "Sisa hari", align: "left", width: "232px" },
  { key: null, label: "Pesan sebelum", align: "left", width: "136px" },
  { key: null, label: "Pemasok", align: "left", width: "minmax(150px,1.2fr)" },
  { key: "stockValue", label: "Nilai stok", align: "right", width: "120px" },
];
const GRID = COLUMNS.map((c) => c.width).join(" ");

export function ProductsScreen() {
  const { today } = useTenant();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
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
      (p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode ?? "").includes(q),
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
  }, [view, query, sort]);

  if (today.status !== "ready") return <ProductsSkeleton />;
  const v = today.data;
  const open = v.products.find((p) => p.id === openId) ?? null;
  const urgent = v.products.filter((p) => p.forecast.reorderBy !== null && p.forecast.reorderBy <= v.today && p.onOrder === 0).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex items-end justify-between gap-8 border-b border-line pb-6">
        <div>
          <Eyebrow>Produk</Eyebrow>
          <h1 className="mt-2 font-display text-[28px] font-semibold leading-9 tracking-[-0.015em]">
            {formatNumber(v.products.length)} produk, {urgent} perlu dipesan
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-2">Diurutkan dari yang paling cepat habis. Klik baris untuk melihat asal angkanya.</p>
        </div>
        <label className="flex h-9 w-80 items-center gap-2 border border-line-strong bg-surface px-3 focus-within:border-teal">
          <Search aria-hidden size={15} className="text-ink-3" />
          <span className="sr-only">Cari produk</span>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Nama, SKU, atau barcode"
            className="h-full flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
          />
          <Kbd>/</Kbd>
        </label>
      </div>

      <div role="table" aria-label="Daftar produk" aria-rowcount={rows.length} className="text-[13px]">
        <div role="row" className="grid h-10 items-center border-b border-line-strong" style={{ gridTemplateColumns: GRID }}>
          {COLUMNS.map((c, i) => {
            const active = c.key !== null && sort.key === c.key;
            return (
              <div key={c.label} role="columnheader" aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className={cx("px-3", i === 0 && "pl-0", c.align === "right" && "text-right")}>
                {c.key ? (
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ key: c.key!, dir: s.key === c.key ? ((-s.dir) as 1 | -1) : 1 }))}
                    className={cx("eyebrow inline-flex items-center gap-1 whitespace-nowrap hover:text-ink", active && "text-ink")}
                  >
                    {c.label}
                    {active ? sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} /> : null}
                  </button>
                ) : (
                  <span className="eyebrow whitespace-nowrap">{c.label}</span>
                )}
              </div>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <div className="pt-8">
            <EmptyState title="Tidak ada produk yang cocok" body={`Tidak ada nama, SKU, atau barcode yang mengandung “${query}”.`} />
          </div>
        ) : (
          rows.map((p) => (
            <button
              key={p.id}
              type="button"
              role="row"
              onClick={() => setOpenId(p.id)}
              className={cx(
                "grid h-12 w-full items-center border-b border-line text-left transition-colors duration-100 hover:bg-surface",
                openId === p.id && "bg-surface",
              )}
              style={{ gridTemplateColumns: GRID }}
            >
              <span role="cell" className="min-w-0 pr-3">
                <span className="block truncate font-medium text-ink">{p.name}</span>
                <span className="block font-mono text-[11px] text-ink-3">{p.sku}</span>
              </span>
              <span role="cell" className="truncate px-3 text-ink-2">{p.categoryName}</span>
              <span role="cell" className="px-3 text-right tabular">
                <span className={cx(p.onHand <= 0 && "font-semibold text-rust")}>{formatNumber(p.onHand)}</span>{" "}
                <span className="text-ink-3">{p.baseUnit}</span>
              </span>
              <span role="cell" className="px-3">
                <DaysLeft product={p} />
              </span>
              <span role="cell" className="px-3">
                <ReorderBy product={p} today={v.today} />
              </span>
              <span role="cell" className="truncate px-3 text-ink-2">{p.supplierName ?? "—"}</span>
              <span role="cell" className="px-3 pr-0 text-right tabular text-ink-2">{formatRupiah(p.stockValue)}</span>
            </button>
          ))
        )}
      </div>

      <AnimatePresence>{open ? <LedgerDrawer key={open.id} product={open} today={v.today} onClose={() => setOpenId(null)} /> : null}</AnimatePresence>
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
  if (d === null) return <span className="text-ink-3">Tidak bergerak</span>;
  const width = Math.min(1, d / 30) * 100;
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap">
      <span className="relative h-1.5 w-24 bg-paper-sunken" aria-hidden>
        <span
          className={cx(
            "absolute inset-y-0 left-0",
            level === "out" || level === "late" ? "bg-rust" : level === "soon" ? "bg-ochre" : "bg-teal/50",
          )}
          style={{ width: `${Math.max(width, level === "out" ? 0 : 3)}%` }}
        />
      </span>
      <span className={cx("tabular", level === "out" || level === "late" ? "font-medium text-rust" : "text-ink-2")}>
        {level === "out" ? "Habis" : `${formatNumber(d)} hr`}
      </span>
      {product.onOrder > 0 ? <span className="rounded-xs bg-teal-weak px-1.5 py-px text-[11px] text-teal">dipesan</span> : null}
    </span>
  );
}

function ReorderBy({ product, today }: { product: ProductRow; today: string }) {
  const by = product.forecast.reorderBy;
  if (!by) return <span className="text-ink-3">—</span>;
  const days = daysBetween(today, by);
  if (product.onOrder > 0) return <span className="text-ink-3">{formatDate(by)}</span>;
  if (days < 0) return <span className="font-medium text-rust">Lewat {-days} hr</span>;
  if (days === 0) return <span className="font-medium text-rust">Hari ini</span>;
  return <span className="tabular text-ink-2">{formatDate(by)}</span>;
}

type TraceRow = {
  id: string;
  occurred_at: string;
  type: "receipt" | "issue" | "adjustment" | "transfer" | "stocktake" | "reversal";
  issue_reason: "sale" | "usage" | "damaged" | "expired" | null;
  reference: string | null;
  note: string | null;
  actor: string;
  delta: string;
  balance: string;
};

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

const TYPE_LABEL: Record<TraceRow["type"], string> = {
  receipt: "Stok masuk",
  issue: "Stok keluar",
  adjustment: "Penyesuaian",
  transfer: "Pindah gudang",
  stocktake: "Opname",
  reversal: "Koreksi",
};
const REASON_LABEL = { sale: "Penjualan", usage: "Pemakaian", damaged: "Rusak", expired: "Kedaluwarsa" } as const;

function LedgerDrawer({ product, today, onClose }: { product: ProductRow; today: string; onClose: () => void }) {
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
        className="fixed inset-0 z-30 bg-ink/15"
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="ledger-title"
        initial={{ x: 32, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 32, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed inset-y-0 right-0 z-40 flex w-[560px] flex-col border-l border-line-strong bg-paper"
      >
        <header className="border-b border-line px-6 pb-5 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Eyebrow>
                {product.sku} · {product.categoryName}
              </Eyebrow>
              <h2 id="ledger-title" className="mt-1.5 font-display text-[20px] font-semibold leading-7">
                {product.name}
              </h2>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Tutup" className="rounded-xs p-1.5 text-ink-3 hover:bg-paper-sunken hover:text-ink">
              <X size={18} />
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-4 divide-x divide-line border border-line bg-surface">
            <DrawerStat label="Stok" value={`${formatNumber(product.onHand)} ${product.baseUnit}`} />
            <DrawerStat label="Terjual per hari" value={formatNumber(f.avgDailyDemand)} />
            <DrawerStat label="Sisa hari" value={f.daysLeft === null ? "—" : formatNumber(f.daysLeft)} />
            <DrawerStat label="Pesan sebelum" value={f.reorderBy ? formatDate(f.reorderBy) : "—"} />
          </dl>
          <p className="mt-3 text-[12px] leading-4 text-ink-3">
            Angka stok tidak pernah diketik langsung. {formatNumber(product.onHand)} {product.baseUnit} adalah jumlah semua mutasi di
            bawah ini{trace.status === "ready" ? ` (${formatNumber(trace.data.total)} mutasi)` : ""}. Keyakinan prakiraan:{" "}
            {{ low: "rendah", medium: "sedang", high: "tinggi" }[f.confidence]}.
          </p>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="sticky top-0 grid grid-cols-[92px_1fr_72px_72px] border-b border-line bg-paper px-6 py-2">
            <span className="eyebrow">Waktu</span>
            <span className="eyebrow">Mutasi</span>
            <span className="eyebrow text-right">Jumlah</span>
            <span className="eyebrow text-right">Saldo</span>
          </div>
          {trace.status === "loading" ? (
            <div className="space-y-3 px-6 py-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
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
                const when = r.occurred_at.slice(0, 10);
                const label = r.type === "issue" && r.issue_reason ? REASON_LABEL[r.issue_reason] : TYPE_LABEL[r.type];
                return (
                  <li key={r.id} className="grid grid-cols-[92px_1fr_72px_72px] items-baseline border-b border-line px-6 py-2.5 text-[13px]">
                    <span className="font-mono text-[11px] text-ink-3">{formatDate(when)}</span>
                    <span className="min-w-0 pr-3">
                      <span className={cx("font-medium", r.type === "reversal" && "text-slate")}>{label}</span>
                      <span className="block truncate text-[12px] text-ink-3">
                        {r.actor}
                        {r.reference ? ` · ${r.reference}` : ""}
                        {r.note ? ` · ${r.note}` : ""}
                      </span>
                    </span>
                    <span className={cx("text-right tabular", delta > 0 ? "text-teal" : "text-ink")}>
                      {delta > 0 ? "+" : ""}
                      {formatNumber(delta)}
                    </span>
                    <span className="text-right font-medium tabular">{formatNumber(Number(r.balance))}</span>
                  </li>
                );
              })}
              {trace.data.total > trace.data.rows.length ? (
                <li className="px-6 py-4 text-[12px] text-ink-3">
                  {formatNumber(trace.data.total - trace.data.rows.length)} mutasi lebih lama tidak ditampilkan.
                </li>
              ) : null}
            </ol>
          )}
        </div>
        <p className="sr-only">Hari ini {formatDate(today)}</p>
      </motion.section>
    </>
  );
}

function DrawerStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-2.5">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-0.5 font-display text-[15px] font-semibold tabular">{value}</dd>
    </div>
  );
}

function ProductsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat produk">
      <div className="space-y-3 border-b border-line pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-[360px]" />
        <Skeleton className="h-4 w-[420px]" />
      </div>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-6 border-b border-line">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="ml-auto h-3 w-40" />
        </div>
      ))}
    </div>
  );
}
