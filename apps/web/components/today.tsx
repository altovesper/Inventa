"use client";

import { type TodayView, withTenant } from "@inventa/db";
import {
  type DailyTask,
  type PurchaseOrderDraft,
  type ReorderTask,
  type TaskKind,
  addDays,
  daysBetween,
  draftsFromTasks,
  formatDate,
  formatNumber,
  formatRupiah,
  formatRupiahShort,
  whatsappLink,
  whatsappMessage,
} from "@inventa/domain";
import { sql } from "drizzle-orm";
import { ArrowUpRight, Check, Copy, Minus, Plus } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cancelOrder,
  clearSnooze,
  nextOrderNumber,
  recordCount,
  recordSentOrder,
  reverseMovement,
  snoozeTask,
  writeOffBatch,
} from "@/lib/actions";
import { useData, useTenantMutation } from "@/lib/data";
import { useTenant } from "@/lib/tenant";
import { Button, EmptyState, Eyebrow, Kbd, Skeleton, cx } from "./ui";

const KIND: Record<TaskKind, { label: string; plural: string; bar: string; text: string; chip: string }> = {
  reorder: { label: "Pesan ulang", plural: "Pesan ulang", bar: "bg-rust", text: "text-rust", chip: "bg-rust-weak text-rust" },
  expiry: { label: "Kedaluwarsa", plural: "Kedaluwarsa", bar: "bg-ochre", text: "text-ochre", chip: "bg-ochre-weak text-ochre" },
  recount: { label: "Periksa stok", plural: "Periksa", bar: "bg-slate", text: "text-slate", chip: "bg-slate-weak text-slate" },
};

type Filter = "all" | TaskKind;

interface Toast {
  id: number;
  message: string;
  undo?: () => Promise<void>;
}

export function TodayScreen() {
  const { tenant, today } = useTenant();
  const { user } = useData();
  const mutate = useTenantMutation();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [orderFor, setOrderFor] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const view = today.status === "ready" ? today.data : null;
  const tasks = useMemo(() => (view ? view.tasks.filter((t) => filter === "all" || t.kind === filter) : []), [view, filter]);
  const selected = tasks.find((t) => t.key === selectedKey) ?? tasks[0] ?? null;
  const canWrite = tenant.role !== "viewer";

  const notify = useCallback((message: string, undo?: () => Promise<void>) => setToast({ id: Date.now(), message, undo }), []);

  const snooze = useCallback(
    async (task: DailyTask) => {
      const until = view!.today;
      await mutate(tenant.id, (tx, s) => snoozeTask(tx, s, task.key, until));
      notify(`“${task.title}” ditunda sampai besok.`, () => mutate(tenant.id, (tx) => clearSnooze(tx, task.key)));
    },
    [mutate, notify, tenant.id, view],
  );

  // J/K or arrows to move, Enter for the main action, T to put off until tomorrow.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [role=dialog]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !selected) return;
      const index = tasks.findIndex((t) => t.key === selected.key);
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedKey(tasks[Math.min(tasks.length - 1, index + 1)]?.key ?? null);
        setOrderFor(null);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedKey(tasks[Math.max(0, index - 1)]?.key ?? null);
        setOrderFor(null);
      } else if (e.key.toLowerCase() === "t" && canWrite) {
        e.preventDefault();
        void snooze(selected);
      } else if (e.key === "Enter" && selected.kind === "reorder" && canWrite) {
        e.preventDefault();
        setOrderFor((selected as ReorderTask).supplierId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tasks, selected, snooze, canWrite]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(selected?.key ?? "")}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected?.key]);

  if (today.status !== "ready") return <TodaySkeleton />;
  const v = today.data;
  const inTransit = v.products.filter((p) => p.onOrder > 0).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid grid-cols-[1fr_auto] items-end gap-10 border-b border-line pb-6">
        <div>
          <Eyebrow>Hari ini · {tenant.name}</Eyebrow>
          <h1 className="mt-2 font-display text-[28px] font-semibold leading-9 tracking-[-0.015em]">
            {v.summary.count === 0 ? "Semua aman hari ini" : `${v.summary.count} hal perlu kamu urus hari ini`}
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-2">
            {v.summary.count === 0 ? (
              "Tidak ada yang perlu dipesan, ditarik, atau dihitung ulang."
            ) : (
              <>
                Kalau dibiarkan, sekitar <strong className="font-semibold text-ink tabular">{formatRupiah(v.summary.totalImpact)}</strong> hilang
                atau terbuang. Yang paling mahal ada di atas.
              </>
            )}
          </p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-line border border-line bg-surface">
          <Stat label="Nilai stok" value={formatRupiahShort(v.stockValue)} />
          <Stat label="Dalam perjalanan" value={`${inTransit} produk`} />
          <Stat label="Produk aktif" value={formatNumber(v.products.length)} />
        </dl>
      </div>

      <div className="flex items-center justify-between border-b border-line">
        <div role="tablist" aria-label="Saring tugas" className="flex">
          {(["all", "reorder", "expiry", "recount"] as const).map((f) => {
            const count = f === "all" ? v.summary.count : v.summary.byKind[f];
            const active = filter === f;
            return (
              <button
                key={f}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setFilter(f);
                  setOrderFor(null);
                }}
                className={cx(
                  "relative flex h-11 items-center gap-2 px-3.5 text-[13px] transition-colors duration-150",
                  active ? "font-medium text-ink" : "text-ink-2 hover:text-ink",
                )}
              >
                {f === "all" ? "Semua" : KIND[f].plural}
                <span className={cx("font-mono text-[11px] tabular", active ? "text-ink" : "text-ink-3")}>{count}</span>
                {active ? <motion.span layoutId="tab-underline" className="absolute inset-x-2 -bottom-px h-0.5 bg-ink" /> : null}
              </button>
            );
          })}
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
          <Kbd>J</Kbd>
          <Kbd>K</Kbd> pilih <span className="mx-1 text-line-strong">·</span>
          <Kbd>Enter</Kbd> kerjakan <span className="mx-1 text-line-strong">·</span>
          <Kbd>T</Kbd> tunda
        </p>
      </div>

      {tasks.length === 0 ? (
        <div className="pt-8">
          <EmptyState
            title={filter === "all" ? "Tidak ada yang perlu diurus" : "Tidak ada tugas jenis ini"}
            body={
              filter === "all"
                ? "Stok cukup sampai pesanan berikutnya, tidak ada batch yang hampir kedaluwarsa, dan opname terakhir cocok. Cek lagi besok pagi."
                : "Coba lihat tab Semua."
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start">
          <ul ref={listRef} aria-label="Tugas hari ini" className="border-r border-line">
            <AnimatePresence initial={false}>
              {tasks.map((task) => (
                <TaskRow
                  key={task.key}
                  task={task}
                  today={v.today}
                  selected={task.key === selected?.key}
                  onSelect={() => {
                    setSelectedKey(task.key);
                    setOrderFor(null);
                  }}
                />
              ))}
            </AnimatePresence>
          </ul>
          <aside className="sticky top-14 max-h-[calc(100dvh-56px)] overflow-y-auto">
            {selected && orderFor !== null ? (
              <OrderPanel
                view={v}
                supplierId={orderFor}
                senderName={user.name.split(" ")[0]!}
                onClose={() => setOrderFor(null)}
                onSent={(number, orderId) => {
                  setOrderFor(null);
                  notify(`${number} tercatat terkirim. Stok bertambah saat barang diterima.`, () =>
                    mutate(tenant.id, (tx) => cancelOrder(tx, orderId)),
                  );
                }}
              />
            ) : selected ? (
              <TaskPanel
                key={selected.key}
                task={selected}
                view={v}
                canWrite={canWrite}
                onOrder={(supplierId) => setOrderFor(supplierId)}
                onSnooze={() => void snooze(selected)}
                notify={notify}
              />
            ) : null}
          </aside>
        </div>
      )}

      <ToastView toast={toast} onDone={() => setToast(null)} />
    </MotionConfig>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[136px] px-4 py-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 font-display text-[17px] font-semibold tabular">{value}</dd>
    </div>
  );
}

function dueLabel(task: DailyTask, today: string): { text: string; late: boolean } {
  const days = daysBetween(today, task.dueOn);
  if (task.kind === "reorder") {
    if (days < 0) return { text: `Terlambat ${-days} hari`, late: true };
    return { text: "Pesan hari ini", late: false };
  }
  if (task.kind === "expiry") {
    if (days <= 0) return { text: "Hari ini", late: true };
    return { text: `${days} hari lagi`, late: false };
  }
  return { text: "Hari ini", late: false };
}

function TaskRow({ task, today, selected, onSelect }: { task: DailyTask; today: string; selected: boolean; onSelect: () => void }) {
  const kind = KIND[task.kind];
  const due = dueLabel(task, today);
  const [amount, ...rest] = task.impactLabel.split(" ");
  return (
    <motion.li
      layout
      data-key={task.key}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
      className="overflow-hidden border-b border-line"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className={cx(
          "group relative grid w-full grid-cols-[1fr_auto] items-center gap-6 py-4 pl-6 pr-6 text-left transition-colors duration-150",
          selected ? "bg-surface" : "hover:bg-surface/60",
        )}
      >
        <span aria-hidden className={cx("absolute inset-y-0 left-0 w-[3px] transition-opacity", kind.bar, selected ? "opacity-100" : "opacity-40 group-hover:opacity-70")} />
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className={cx("font-mono text-[11px] uppercase tracking-[0.08em]", kind.text)}>{kind.label}</span>
            <span className={cx("rounded-xs px-1.5 py-px text-[11px] font-medium", due.late ? kind.chip : "bg-paper-sunken text-ink-2")}>{due.text}</span>
          </span>
          <span className="mt-1 block truncate font-display text-[15px] font-semibold leading-6">{task.title}</span>
          <span className="block truncate text-[13px] text-ink-2">{task.detail}</span>
        </span>
        <span className="text-right">
          <span className="block font-display text-[16px] font-semibold tabular">{amount}</span>
          <span className="block text-[12px] text-ink-3">{rest.join(" ")}</span>
        </span>
      </button>
    </motion.li>
  );
}

function TaskPanel({
  task,
  view,
  canWrite,
  onOrder,
  onSnooze,
  notify,
}: {
  task: DailyTask;
  view: TodayView;
  canWrite: boolean;
  onOrder: (supplierId: string) => void;
  onSnooze: () => void;
  notify: (message: string, undo?: () => Promise<void>) => void;
}) {
  const { tenant } = useTenant();
  const mutate = useTenantMutation();
  const product = view.products.find((p) => p.id === task.productId)!;
  const kind = KIND[task.kind];
  const [busy, setBusy] = useState(false);
  const [counted, setCounted] = useState("");

  const sameSupplier =
    task.kind === "reorder"
      ? view.tasks.filter((t): t is ReorderTask => t.kind === "reorder" && t.key !== task.key && t.supplierId === task.supplierId)
      : [];

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.16 }} className="px-6 py-5">
      <Eyebrow className={kind.text}>{kind.label}</Eyebrow>
      <h2 className="mt-1.5 font-display text-[19px] font-semibold leading-7 tracking-[-0.01em]">{task.title}</h2>
      <p className="mt-0.5 text-[13px] text-ink-2">
        {product.sku} · stok {formatNumber(product.onHand)} {product.baseUnit}
      </p>

      <div className="mt-5 border-y border-line py-4">
        <p className="font-display text-[26px] font-semibold leading-8 tabular">{formatRupiah(task.impact)}</p>
        <p className="text-[13px] text-ink-2">{task.impactLabel.split(" ").slice(1).join(" ")}</p>
      </div>

      <div className="mt-4 space-y-2">
        {!canWrite ? (
          <p className="border border-line bg-paper-sunken px-3 py-2 text-[13px] text-ink-2">
            Kamu masuk sebagai pengamat, jadi hanya bisa melihat. Minta pemilik atau manajer untuk mengerjakan.
          </p>
        ) : task.kind === "reorder" ? (
          <>
            <Button variant="primary" className="w-full" disabled={!task.supplierId} onClick={() => task.supplierId && onOrder(task.supplierId)}>
              Buat pesanan ke {product.supplierName ?? "pemasok"}
              <Kbd className="ml-1 border-white/30 bg-transparent text-white/80">Enter</Kbd>
            </Button>
            {sameSupplier.length > 0 ? (
              <p className="text-[12px] text-ink-3">
                {sameSupplier.length} barang lain dari pemasok ini juga perlu dipesan; semuanya masuk satu pesanan.
              </p>
            ) : null}
          </>
        ) : task.kind === "expiry" && task.expired ? (
          <Button
            variant="primary"
            className="w-full"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const movementId = await mutate(tenant.id, (tx, s) =>
                  writeOffBatch(tx, s, { productId: task.productId, batchId: task.batchId, batchNo: task.batchNo, today: view.today }),
                );
                notify(`Batch ${task.batchNo} dicatat keluar sebagai kedaluwarsa.`, () =>
                  mutate(tenant.id, (tx, s) => reverseMovement(tx, s, { movementId, note: "Batal catat kedaluwarsa", today: view.today })),
                );
              })
            }
          >
            Catat keluar sebagai kedaluwarsa
          </Button>
        ) : task.kind === "expiry" ? (
          <Button
            variant="primary"
            className="w-full"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const until = addDays(task.dueOn, -1);
                await mutate(tenant.id, (tx, s) => snoozeTask(tx, s, task.key, until));
                notify(`Batch ${task.batchNo} ditandai sudah dipajang di depan.`, () => mutate(tenant.id, (tx) => clearSnooze(tx, task.key)));
              })
            }
          >
            Sudah dipajang di depan atau diberi diskon
          </Button>
        ) : (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const value = Number(counted.replace(",", "."));
              if (!Number.isFinite(value) || value < 0) return;
              void run(async () => {
                const variance = await mutate(tenant.id, (tx, s) => recordCount(tx, s, { productId: task.productId, counted: value, today: view.today }));
                notify(
                  variance === 0
                    ? `${product.name} cocok dengan catatan.`
                    : `Selisih ${variance > 0 ? "+" : ""}${formatNumber(variance)} ${product.baseUnit} dicatat. Tugas ini disembunyikan seminggu.`,
                );
              });
            }}
          >
            <label htmlFor="counted" className="text-[13px] font-medium">
              Jumlah yang ada di rak sekarang
            </label>
            <div className="flex gap-2">
              <div className="flex h-9 flex-1 items-center border border-line-strong bg-surface focus-within:border-teal">
                <input
                  id="counted"
                  inputMode="decimal"
                  autoComplete="off"
                  value={counted}
                  onChange={(e) => setCounted(e.target.value.replace(/[^\d.,]/g, ""))}
                  placeholder={formatNumber(product.onHand)}
                  className="h-full w-full bg-transparent px-3 text-[14px] tabular outline-none"
                />
                <span className="pr-3 text-[13px] text-ink-3">{product.baseUnit}</span>
              </div>
              <Button type="submit" variant="primary" disabled={busy || counted === ""}>
                Simpan hitungan
              </Button>
            </div>
            <p className="text-[12px] text-ink-3">Selisih dicatat sebagai mutasi opname, tidak menimpa angka lama.</p>
          </form>
        )}
        {canWrite ? (
          <Button variant="ghost" className="w-full" onClick={onSnooze}>
            Tunda sampai besok <Kbd className="ml-1">T</Kbd>
          </Button>
        ) : null}
      </div>

      <h3 className="eyebrow mt-6">Kenapa angka ini</h3>
      <ol className="mt-2 space-y-2.5">
        {task.why.map((line, i) => (
          <li key={i} className="grid grid-cols-[24px_1fr] text-[13px] leading-5 text-ink-2">
            <span className="font-mono text-[11px] leading-5 text-ink-3 tabular">{String(i + 1).padStart(2, "0")}</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>

      {task.kind === "reorder" ? <DemandSpark product={product} today={view.today} /> : null}

    </motion.div>
  );
}

/** Last 28 days of sales as thin bars, so "rata-rata" has a picture behind it. */
function DemandSpark({ product, today }: { product: TodayView["products"][number]; today: string }) {
  const { tenant } = useTenant();
  const days = Array.from({ length: 28 }, (_, i) => addDays(today, i - 28));
  const [series, setSeries] = useState<number[] | null>(null);
  const { db, user } = useData();

  useEffect(() => {
    let cancelled = false;
    const from = addDays(today, -28);
    void withTenant(db, { tenantId: tenant.id, userId: user.id }, async (tx) => {
      const r = await tx.execute<{ day: string; qty_out: string }>(
        sql`SELECT day::text AS day, qty_out FROM daily_demand WHERE product_id = ${product.id} AND day >= ${from}::date AND day < ${today}::date`,
      );
      const map = new Map(r.rows.map((x) => [x.day, Number(x.qty_out)]));
      if (!cancelled) setSeries(Array.from({ length: 28 }, (_, i) => map.get(addDays(from, i)) ?? 0));
    });
    return () => {
      cancelled = true;
    };
  }, [db, user.id, tenant.id, product.id, today]);

  const max = Math.max(1, ...(series ?? [1]));
  return (
    <figure className="mt-5">
      <figcaption className="flex items-baseline justify-between">
        <span className="eyebrow">Terjual 28 hari terakhir</span>
        <span className="font-mono text-[11px] text-ink-3">{formatDate(days[0]!)} – {formatDate(addDays(today, -1))}</span>
      </figcaption>
      <div className="mt-2 flex h-14 items-end gap-[3px] border-b border-line" aria-hidden>
        {(series ?? days.map(() => 0)).map((q, i) => {
          const weekend = [0, 6].includes(new Date(`${days[i]}T00:00:00Z`).getUTCDay());
          return (
            <span
              key={days[i]}
              title={`${formatDate(days[i]!, { weekday: true })}: ${formatNumber(q)} ${product.baseUnit}`}
              className={cx("flex-1 transition-[height] duration-200", series ? (weekend ? "bg-teal" : "bg-teal/45") : "skeleton")}
              style={{ height: series ? `${Math.max(2, (q / max) * 100)}%` : "30%" }}
            />
          );
        })}
      </div>
      <p className="mt-1.5 text-[12px] text-ink-3">Batang gelap = Sabtu dan Minggu.</p>
    </figure>
  );
}

function OrderPanel({
  view,
  supplierId,
  senderName,
  onClose,
  onSent,
}: {
  view: TodayView;
  supplierId: string;
  senderName: string;
  onClose: () => void;
  onSent: (number: string, orderId: string) => void;
}) {
  const { tenant } = useTenant();
  const mutate = useTenantMutation();
  const reorders = view.tasks.filter((t): t is ReorderTask => t.kind === "reorder" && t.supplierId === supplierId);
  const base = useMemo(() => draftsFromTasks(reorders, view.products, view.suppliers, view.today).drafts[0], [reorders, view]);
  const supplier = view.suppliers.find((s) => s.id === supplierId)!;
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(base?.lines.map((l) => [l.productId, l.qty]) ?? []));
  const [number, setNumber] = useState("PO-…");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const { db, user } = useData();

  useEffect(() => {
    void withTenant(db, { tenantId: tenant.id, userId: user.id }, (tx) => nextOrderNumber(tx, view.today)).then(setNumber);
  }, [db, user.id, tenant.id, view.today]);

  if (!base) return null;
  const draft: PurchaseOrderDraft = {
    ...base,
    lines: base.lines
      .map((l) => ({ ...l, qty: qty[l.productId] ?? l.qty, baseQty: (qty[l.productId] ?? l.qty) * (l.qty === 0 ? 1 : l.baseQty / l.qty) }))
      .filter((l) => l.qty > 0),
  };
  const message = whatsappMessage(draft, { businessName: tenant.name, orderNumber: number, contactName: supplier.contactName, senderName });
  const cost = new Map(view.products.map((p) => [p.id, p.unitCost]));
  const estimate = draft.lines.reduce((sum, l) => sum + l.baseQty * (cost.get(l.productId) ?? 0), 0);

  return (
    <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.16 }} className="px-6 py-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Eyebrow>Pesanan baru · {number}</Eyebrow>
          <h2 className="mt-1.5 font-display text-[19px] font-semibold leading-7">{supplier.name}</h2>
          <p className="text-[13px] text-ink-2">
            {supplier.contactName} · datang paling lambat {formatDate(draft.expectedOn, { weekday: true })}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Kembali
        </Button>
      </div>

      <table className="mt-5 w-full border-y border-line text-[13px]">
        <caption className="sr-only">Barang yang dipesan</caption>
        <tbody>
          {base.lines.map((l) => {
            const value = qty[l.productId] ?? l.qty;
            return (
              <tr key={l.productId} className="border-b border-line last:border-0">
                <td className="py-2.5 pr-3">
                  <span className="block font-medium">{l.name}</span>
                  <span className="font-mono text-[11px] text-ink-3">{l.sku}</span>
                </td>
                <td className="py-2.5">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      aria-label={`Kurangi ${l.name}`}
                      onClick={() => setQty((q) => ({ ...q, [l.productId]: Math.max(0, value - 1) }))}
                      className="flex size-7 items-center justify-center rounded-xs border border-line hover:border-line-strong"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-16 text-center tabular">
                      {formatNumber(value)} {l.unit}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah ${l.name}`}
                      onClick={() => setQty((q) => ({ ...q, [l.productId]: value + 1 }))}
                      className="flex size-7 items-center justify-center rounded-xs border border-line hover:border-line-strong"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 flex justify-between text-[13px]">
        <span className="text-ink-2">Perkiraan biaya</span>
        <span className="font-medium tabular">{formatRupiah(estimate)}</span>
      </p>

      <h3 className="eyebrow mt-5">Pesan WhatsApp</h3>
      <pre className="mt-2 whitespace-pre-wrap border border-line bg-surface px-3.5 py-3 font-sans text-[13px] leading-5 text-ink">{message}</pre>

      <div className="mt-4 space-y-2">
        <a
          href={supplier.whatsappPhone ? whatsappLink(supplier.whatsappPhone, message) : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={busy || draft.lines.length === 0}
          onClick={(e) => {
            if (busy || draft.lines.length === 0) {
              e.preventDefault();
              return;
            }
            setBusy(true);
            void mutate(tenant.id, (tx, s) => recordSentOrder(tx, s, { draft, number, message, today: view.today, unitCost: cost }))
              .then((orderId) => onSent(number, orderId))
              .finally(() => setBusy(false));
          }}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xs bg-teal text-[13px] font-medium text-white transition-colors duration-150 hover:bg-teal-hover aria-disabled:opacity-50"
        >
          Buka WhatsApp dan catat pesanan <ArrowUpRight aria-hidden size={14} />
        </a>
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => {
            void navigator.clipboard.writeText(message).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Tersalin" : "Salin pesan saja"}
        </Button>
        <p className="text-[12px] leading-4 text-ink-3">
          WhatsApp hanya membuka draf; kamu yang menekan kirim. Nomor pemasok di demo ini fiktif.
        </p>
      </div>
    </motion.div>
  );
}

function ToastView({ toast, onDone }: { toast: Toast | null; onDone: () => void }) {
  const [undoing, setUndoing] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, 6000);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex items-center gap-4 bg-ink py-2.5 pl-4 pr-2 text-[13px] text-white"
          >
            <Check aria-hidden size={14} className="text-teal-weak" />
            <span>{toast.message}</span>
            {toast.undo ? (
              <button
                type="button"
                disabled={undoing}
                onClick={async () => {
                  setUndoing(true);
                  await toast.undo?.();
                  setUndoing(false);
                  onDone();
                }}
                className="rounded-xs px-2.5 py-1 font-medium text-teal-weak hover:bg-white/10"
              >
                Batalkan
              </button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat tugas hari ini">
      <div className="space-y-3 border-b border-line pb-6">
        <Skeleton className="h-3 w-44" />
        <Skeleton className="h-8 w-[420px]" />
        <Skeleton className="h-4 w-[380px]" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_400px]">
        <div className="border-r border-line">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-6 border-b border-line px-6 py-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-4 w-80" />
                <Skeleton className="h-3 w-64" />
              </div>
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
        <div className="space-y-3 px-6 py-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    </div>
  );
}
