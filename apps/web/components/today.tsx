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
import { ArrowLeft, ArrowUpRight, Check, Clock3, Copy, Minus, Plus, Undo2, X } from "lucide-react";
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
import { Button, EmptyState, Eyebrow, Kbd, Skeleton, buttonClass, cx } from "./ui";

const KIND: Record<TaskKind, { label: string; text: string; band: string; bar: string; soft: string }> = {
  reorder: { label: "Pesan ulang", text: "text-rust", band: "bg-rust", bar: "bg-rust", soft: "bg-rust-soft" },
  expiry: { label: "Kedaluwarsa", text: "text-ochre", band: "bg-ochre", bar: "bg-ochre", soft: "bg-ochre-soft" },
  recount: { label: "Periksa stok", text: "text-slate", band: "bg-slate", bar: "bg-slate", soft: "bg-slate-soft" },
};
const KIND_ORDER: TaskKind[] = ["reorder", "expiry", "recount"];

type Filter = "all" | TaskKind;

interface Toast {
  id: number;
  message: string;
  undo?: () => Promise<void>;
}

const rank = (i: number) => String(i + 1).padStart(2, "0");

export function TodayScreen() {
  const { tenant, today } = useTenant();
  const { user } = useData();
  const mutate = useTenantMutation();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [orderFor, setOrderFor] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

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
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [role=dialog], [role=menu]")) return;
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
      } else if (e.key === "Enter" && selected.kind === "reorder" && canWrite && !(e.target instanceof HTMLButtonElement)) {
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
  const selectedIndex = selected ? v.tasks.findIndex((t) => t.key === selected.key) : -1;

  return (
    <MotionConfig reducedMotion="user">
      <section className="grid grid-cols-[minmax(0,1fr)_420px] items-center gap-12">
        <div>
          <Eyebrow>Hari ini · {formatDate(v.today, { weekday: true })}</Eyebrow>
          <h1 className="mt-4 max-w-[720px] text-[40px] font-bold leading-[1.08] tracking-[-0.015em]">
            {v.summary.count === 0 ? (
              <>
                Semua beres hari ini.
              </>
            ) : (
              <>
                {v.summary.count} hal perlu kamu urus hari ini.
              </>
            )}
          </h1>
          <p className="mt-4 max-w-[600px] text-[16px] leading-7 text-muted">
            {v.summary.count === 0 ? (
              "Tidak ada yang perlu dipesan, ditarik dari rak, atau dihitung ulang. Cek lagi besok pagi."
            ) : (
              <>
                Diurutkan dari kerugian terbesar. Kalau dibiarkan, sekitar{" "}
                <strong className="font-bold text-ink tabular">{formatRupiah(v.summary.totalImpact)}</strong> hilang dari penjualan
                atau terbuang karena kedaluwarsa.
              </>
            )}
          </p>
          <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-muted">
            <span className="flex items-center gap-1.5">
              <Kbd>J</Kbd>
              <Kbd>K</Kbd> pilih tugas
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>Enter</Kbd> kerjakan
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>T</Kbd> tunda sampai besok
            </span>
          </p>
        </div>
        <Recap view={v} filter={filter} onFilter={(f) => (setFilter(f), setOrderFor(null), setSelectedKey(null))} />
      </section>

      {tasks.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            stamp="Beres"
            title={filter === "all" ? "Tidak ada yang perlu diurus" : "Tidak ada tugas jenis ini"}
            body={
              filter === "all"
                ? "Stok cukup sampai pesanan berikutnya, tidak ada batch yang hampir kedaluwarsa, dan opname terakhir cocok dengan catatan."
                : "Semua tugas jenis ini sudah dikerjakan atau ditunda."
            }
            action={
              filter === "all" ? null : (
                <Button onClick={() => setFilter("all")}>Tampilkan semua tugas</Button>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)_448px] items-start gap-8">
          <section className="sheet overflow-hidden" aria-labelledby="daftar-kerja">
            <div className="flex h-14 items-center gap-3 border-b-[1.5px] border-ink bg-paper px-5">
              <h2 id="daftar-kerja" className="text-[19px] font-bold">
                Daftar kerja
              </h2>
              <span className="text-[13px] text-muted">
                {tasks.length} tugas, urut dampak Rupiah
              </span>
              {filter !== "all" ? (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="ml-auto flex h-7 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sheet pl-3 pr-2 text-[12px] font-bold hover:bg-teal-soft"
                >
                  {KIND[filter].label}
                  <X aria-hidden size={13} strokeWidth={2.75} />
                  <span className="sr-only">hapus saringan</span>
                </button>
              ) : null}
            </div>
            <ol ref={listRef} aria-label="Tugas hari ini">
              <AnimatePresence initial={false}>
                {tasks.map((task) => (
                  <TaskRow
                    key={task.key}
                    task={task}
                    index={v.tasks.indexOf(task)}
                    today={v.today}
                    selected={task.key === selected?.key}
                    onSelect={() => {
                      setSelectedKey(task.key);
                      setOrderFor(null);
                    }}
                  />
                ))}
              </AnimatePresence>
            </ol>
          </section>

          <aside className="sticky top-[100px]">
            <AnimatePresence mode="wait" initial={false}>
              {selected && orderFor !== null ? (
                <OrderPanel
                  key={`order-${orderFor}`}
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
                  index={selectedIndex}
                  view={v}
                  canWrite={canWrite}
                  onOrder={(supplierId) => setOrderFor(supplierId)}
                  onSnooze={() => void snooze(selected)}
                  notify={notify}
                />
              ) : null}
            </AnimatePresence>
          </aside>
        </div>
      )}

      <ToastView toast={toast} onDone={() => setToast(null)} />
    </MotionConfig>
  );
}

/** A receipt: what is at stake per kind of task, the total double-ruled. Rows filter the list. */
function Recap({ view, filter, onFilter }: { view: TodayView; filter: Filter; onFilter: (f: Filter) => void }) {
  const byKind = KIND_ORDER.map((kind) => {
    const list = view.tasks.filter((t) => t.kind === kind);
    return { kind, count: list.length, impact: list.reduce((s, t) => s + t.impact, 0) };
  });
  const inTransit = view.products.filter((p) => p.onOrder > 0).length;

  return (
    <div className="sheet">
      <div className="flex items-center justify-between border-b-[1.5px] border-ink bg-teal-soft px-5 py-2.5">
        <span className="label-mono text-ink">Rekap hari ini</span>
        <span className="font-mono text-[11px] text-muted">{view.tenant.name}</span>
      </div>
      <div className="px-5 pb-1 pt-2">
        {byKind.map((row) => {
          const active = filter === row.kind;
          return (
            <button
              key={row.kind}
              type="button"
              aria-pressed={active}
              disabled={row.count === 0}
              onClick={() => onFilter(active ? "all" : row.kind)}
              className={cx(
                "group -mx-2 flex w-[calc(100%+16px)] items-baseline gap-2 rounded-sm px-2 py-[7px] text-left transition-colors disabled:cursor-default disabled:opacity-45",
                active ? "bg-teal-soft" : "enabled:hover:bg-paper",
              )}
            >
              <span aria-hidden className={cx("size-2.5 shrink-0 translate-y-[-1px] rounded-[2px] border-[1.5px] border-ink", KIND[row.kind].bar)} />
              <span className={cx("text-[14px]", active && "font-bold")}>
                {KIND[row.kind].label} <span className="font-mono text-[12px] text-muted">×{row.count}</span>
              </span>
              <span aria-hidden className="mx-1 flex-1 translate-y-[-4px] border-b-2 border-dotted border-ink/25" />
              <span className="font-mono text-[13.5px] tabular">{formatRupiah(row.impact)}</span>
            </button>
          );
        })}
      </div>
      <div className="mx-5 flex items-baseline justify-between border-t-[1.5px] border-ink py-3">
        <span className="text-[14px] font-bold">Dipertaruhkan</span>
        <span className="tally font-display text-[26px] font-bold tabular">{formatRupiah(view.summary.totalImpact)}</span>
      </div>
      <dl className="grid grid-cols-3 divide-x-[1.5px] divide-ink/10 border-t-[1.5px] border-ink/12">
        <RecapStat label="Nilai stok" value={formatRupiahShort(view.stockValue)} />
        <RecapStat label="Dalam jalan" value={`${inTransit} produk`} />
        <RecapStat label="Produk" value={formatNumber(view.products.length)} />
      </dl>
    </div>
  );
}

function RecapStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-2.5">
      <dt className="label-mono text-[10px]">{label}</dt>
      <dd className="mt-0.5 font-display text-[17px] font-bold tabular">{value}</dd>
    </div>
  );
}

function dueLabel(task: DailyTask, today: string): { text: string; late: boolean } {
  const days = daysBetween(today, task.dueOn);
  if (task.kind === "reorder") {
    if (days < 0) return { text: `Terlambat ${-days} hari`, late: true };
    return { text: "Pesan hari ini", late: true };
  }
  if (task.kind === "expiry") {
    if (task.expired) return { text: "Sudah lewat tanggal", late: true };
    if (days <= 0) return { text: "Kedaluwarsa hari ini", late: true };
    return { text: `${days} hari lagi`, late: false };
  }
  return { text: "Hitung hari ini", late: false };
}

function TaskRow({
  task,
  index,
  today,
  selected,
  onSelect,
}: {
  task: DailyTask;
  index: number;
  today: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const kind = KIND[task.kind];
  const due = dueLabel(task, today);
  const [amount, ...rest] = task.impactLabel.split(" ");
  return (
    <motion.li
      layout="position"
      data-key={task.key}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
      className="overflow-hidden border-b-[1.5px] border-ink/12 last:border-b-0"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className={cx(
          "relative grid w-full grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-4 py-[18px] pl-5 pr-6 text-left transition-colors duration-150",
          selected ? "bg-teal-soft/70" : "hover:bg-paper/70",
        )}
      >
        {selected ? <span aria-hidden className={cx("absolute inset-y-0 left-0 w-[5px]", kind.bar)} /> : null}
        <span
          className={cx(
            "flex size-[34px] items-center justify-center rounded-xs border-[1.5px] border-ink font-mono text-[12px] font-medium tabular transition-colors",
            selected ? "bg-ink text-sheet" : "bg-sheet",
          )}
        >
          {rank(index)}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2.5">
            <span className={cx("stamp", kind.text)}>{kind.label}</span>
            <span className={cx("flex items-center gap-1 text-[12.5px]", due.late ? "font-bold text-rust" : "text-muted")}>
              {due.late ? <Clock3 aria-hidden size={13} strokeWidth={2.5} /> : null}
              {due.text}
            </span>
          </span>
          <span className="mt-1.5 block truncate font-display text-[19px] font-bold leading-6">{task.title}</span>
          <span className="mt-0.5 block truncate text-[13.5px] text-muted">{task.detail}</span>
        </span>
        <span className="text-right">
          <span className="block font-display text-[22px] font-bold leading-7 tabular">{amount}</span>
          <span className="block text-[12px] text-muted">{rest.join(" ")}</span>
        </span>
      </button>
    </motion.li>
  );
}

const panelMotion = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: 0.16, ease: [0.2, 0.8, 0.2, 1] as const },
};

function TaskPanel({
  task,
  index,
  view,
  canWrite,
  onOrder,
  onSnooze,
  notify,
}: {
  task: DailyTask;
  index: number;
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
    <motion.div {...panelMotion} className="sheet overflow-hidden">
      <div aria-hidden className={cx("h-1.5", kind.band)} />
      <div className="border-b-[1.5px] border-ink/15 bg-paper px-6 pb-4 pt-3.5">
        <p className={cx("font-mono text-[11px] uppercase tracking-[0.1em]", kind.text)}>
          {kind.label} · tugas {rank(index)}
        </p>
        <h2 className="mt-1 text-[24px] font-bold leading-7">{task.title}</h2>
      </div>

      <div className="px-6 py-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="tally font-display text-[40px] font-bold leading-none tabular">{formatRupiah(task.impact)}</p>
            <p className="mt-2 text-[13.5px] text-muted">{task.impactLabel.split(" ").slice(1).join(" ")}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[11.5px] text-muted">{product.sku}</p>
            <p className="text-[13.5px]">
              Stok <strong className="tabular">{formatNumber(product.onHand)}</strong> {product.baseUnit}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2.5 border-y-[1.5px] border-ink/12 py-4">
          {!canWrite ? (
            <p className="rounded-sm border-[1.5px] border-ink/30 bg-paper px-3 py-2.5 text-[13px] leading-5 text-muted">
              Kamu masuk sebagai <strong className="text-ink">pengamat</strong>, jadi hanya bisa melihat. Pemilik atau manajer yang
              mengerjakan tugas ini.
            </p>
          ) : task.kind === "reorder" ? (
            <>
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={!task.supplierId}
                onClick={() => task.supplierId && onOrder(task.supplierId)}
              >
                Buat pesanan ke {product.supplierName ?? "pemasok"}
              </Button>
              {sameSupplier.length > 0 ? (
                <p className="text-[12.5px] leading-5 text-muted">
                  {sameSupplier.length} barang lain dari pemasok ini juga perlu dipesan. Semuanya masuk satu pesanan.
                </p>
              ) : null}
            </>
          ) : task.kind === "expiry" && task.expired ? (
            <Button
              variant="primary"
              size="lg"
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
              size="lg"
              className="w-full"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const until = addDays(task.dueOn, -1);
                  await mutate(tenant.id, (tx, s) => snoozeTask(tx, s, task.key, until));
                  notify(`Batch ${task.batchNo} ditandai sudah ditangani.`, () => mutate(tenant.id, (tx) => clearSnooze(tx, task.key)));
                })
              }
            >
              Sudah dipajang di depan atau didiskon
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
              <label htmlFor="counted" className="text-[13.5px] font-bold">
                Jumlah yang ada di rak sekarang
              </label>
              <div className="flex gap-2">
                <div className="flex h-12 flex-1 items-center rounded-sm border-[1.5px] border-ink bg-sheet focus-within:outline-3 focus-within:outline-brass">
                  <input
                    id="counted"
                    inputMode="decimal"
                    autoComplete="off"
                    value={counted}
                    onChange={(e) => setCounted(e.target.value.replace(/[^\d.,]/g, ""))}
                    placeholder={formatNumber(product.onHand)}
                    className="h-full w-full bg-transparent px-3 font-display text-[20px] font-bold tabular outline-none placeholder:font-normal placeholder:text-faint"
                  />
                  <span className="pr-3 text-[13px] text-muted">{product.baseUnit}</span>
                </div>
                <Button type="submit" variant="primary" size="lg" disabled={busy || counted === ""}>
                  Simpan hitungan
                </Button>
              </div>
              <p className="text-[12.5px] leading-5 text-muted">
                Catatan sistem: {formatNumber(product.onHand)} {product.baseUnit}. Selisihnya dicatat sebagai mutasi opname, angka lama tidak ditimpa.
              </p>
            </form>
          )}
          {canWrite ? (
            <Button variant="ghost" size="sm" className="w-full" onClick={onSnooze}>
              Tunda sampai besok <Kbd className="ml-1">T</Kbd>
            </Button>
          ) : null}
        </div>

        <h3 className="mt-5 font-mono text-[11.5px] uppercase tracking-[0.1em] text-teal">Kenapa angka ini</h3>
        <ol className="mt-3 space-y-3">
          {task.why.map((line, i) => (
            <li key={i} className="grid grid-cols-[26px_1fr] gap-1 text-[13.5px] leading-[21px]">
              <span className="flex size-[20px] items-center justify-center rounded-full border-[1.5px] border-ink font-mono text-[10.5px] tabular">
                {i + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {task.kind === "reorder" ? <DemandSpark product={product} today={view.today} /> : null}
      </div>
    </motion.div>
  );
}

/** Last 28 days of sales as bars, so "rata-rata" has a picture behind it. */
function DemandSpark({ product, today }: { product: TodayView["products"][number]; today: string }) {
  const { tenant } = useTenant();
  const [series, setSeries] = useState<number[] | null>(null);
  const { db, user } = useData();
  const from = addDays(today, -28);

  useEffect(() => {
    let cancelled = false;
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
  }, [db, user.id, tenant.id, product.id, today, from]);

  const values = series ?? Array.from({ length: 28 }, () => 0);
  const max = Math.max(1, ...values);
  return (
    <figure className="mt-6 rounded-sm border-[1.5px] border-ink bg-paper/60 p-3.5">
      <figcaption className="flex items-baseline justify-between">
        <span className="text-[13px] font-bold">Terjual 28 hari terakhir</span>
        <span className="font-mono text-[11px] text-muted">
          {formatDate(from)} – {formatDate(addDays(today, -1))}
        </span>
      </figcaption>
      <div className="mt-3 flex h-16 items-end gap-[3px] border-b-[1.5px] border-ink" aria-hidden>
        {values.map((q, i) => {
          const day = addDays(from, i);
          const weekend = [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
          return (
            <span
              key={day}
              title={`${formatDate(day, { weekday: true })}: ${formatNumber(q)} ${product.baseUnit}`}
              className={cx("flex-1 rounded-t-[1px] transition-[height] duration-200", series ? (weekend ? "bg-teal" : "bg-teal/40") : "skeleton")}
              style={{ height: series ? `${Math.max(3, (q / max) * 100)}%` : "30%" }}
            />
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-3 text-[12px] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 bg-teal" /> Sabtu dan Minggu
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 bg-teal/40" /> hari kerja
        </span>
      </p>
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
  const blocked = busy || draft.lines.length === 0;

  return (
    <motion.div {...panelMotion} className="sheet overflow-hidden">
      <div aria-hidden className="h-1.5 bg-teal" />
      <div className="border-b-[1.5px] border-ink/15 bg-paper px-6 pb-4 pt-3.5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-teal">Pesanan baru · {number}</p>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[12px] font-bold text-teal hover:bg-teal-soft"
          >
            <ArrowLeft aria-hidden size={14} strokeWidth={2.5} /> Kembali
          </button>
        </div>
        <h2 className="mt-1 text-[24px] font-bold leading-7">{supplier.name}</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          {supplier.contactName} · datang paling lambat {formatDate(draft.expectedOn, { weekday: true })}
        </p>
      </div>

      <div className="px-6 py-5">
        <table className="w-full text-[13.5px]">
          <caption className="sr-only">Barang yang dipesan</caption>
          <thead>
            <tr className="border-b-[1.5px] border-ink">
              <th className="label-mono pb-1.5 text-left font-normal">Barang</th>
              <th className="label-mono pb-1.5 text-right font-normal">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {base.lines.map((l) => {
              const value = qty[l.productId] ?? l.qty;
              return (
                <tr key={l.productId} className="border-b-[1.5px] border-ink/12">
                  <td className="py-3 pr-3">
                    <span className="block font-bold">{l.name}</span>
                    <span className="font-mono text-[11px] text-muted">{l.sku}</span>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        aria-label={`Kurangi ${l.name}`}
                        onClick={() => setQty((q) => ({ ...q, [l.productId]: Math.max(0, value - 1) }))}
                        className="flex size-8 items-center justify-center rounded-l-sm border-[1.5px] border-ink bg-sheet hover:bg-teal-soft"
                      >
                        <Minus size={14} strokeWidth={2.5} />
                      </button>
                      <span className="flex h-8 w-[76px] items-center justify-center border-y-2 border-ink bg-sheet font-bold tabular">
                        {formatNumber(value)} {l.unit}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${l.name}`}
                        onClick={() => setQty((q) => ({ ...q, [l.productId]: value + 1 }))}
                        className="flex size-8 items-center justify-center rounded-r-sm border-[1.5px] border-ink bg-sheet hover:bg-teal-soft"
                      >
                        <Plus size={14} strokeWidth={2.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 flex items-baseline justify-between">
          <span className="text-[13.5px] font-bold">Perkiraan biaya</span>
          <span className="tally font-display text-[22px] font-bold tabular">{formatRupiah(estimate)}</span>
        </p>

        <div className="mt-5 rounded-sm border-[1.5px] border-dashed border-ink/35 bg-paper/70">
          <p className="label-mono border-b border-dashed border-ink/25 px-3.5 py-1.5">Pratinjau pesan WhatsApp</p>
          <pre className="max-h-[220px] overflow-y-auto whitespace-pre-wrap px-3.5 py-3 font-sans text-[13px] leading-5">{message}</pre>
        </div>

        <div className="mt-5 space-y-2.5">
          <a
            href={supplier.whatsappPhone && !blocked ? whatsappLink(supplier.whatsappPhone, message) : undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={blocked}
            onClick={(e) => {
              if (blocked) {
                e.preventDefault();
                return;
              }
              setBusy(true);
              void mutate(tenant.id, (tx, s) => recordSentOrder(tx, s, { draft, number, message, today: view.today, unitCost: cost }))
                .then((orderId) => onSent(number, orderId))
                .finally(() => setBusy(false));
            }}
            className={buttonClass("primary", "lg", "w-full")}
          >
            Buka WhatsApp dan catat pesanan <ArrowUpRight aria-hidden size={16} strokeWidth={2.5} />
          </a>
          <Button
            className="w-full"
            onClick={() => {
              void navigator.clipboard.writeText(message).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              });
            }}
          >
            {copied ? <Check size={15} strokeWidth={2.5} /> : <Copy size={15} strokeWidth={2.25} />} {copied ? "Tersalin" : "Salin pesan saja"}
          </Button>
          <p className="text-[12px] leading-[18px] text-muted">
            WhatsApp hanya membuka draf; kamu yang menekan kirim. Nomor pemasok di demo ini fiktif.
          </p>
        </div>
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
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-8 z-40 flex justify-center">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex items-center gap-3 rounded-md border-[1.5px] border-ink bg-ink py-2 pl-3 pr-2 text-[13.5px] text-sheet shadow-[var(--shadow-teal-lg)]"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-brass text-ink">
              <Check aria-hidden size={14} strokeWidth={3} />
            </span>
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
                className="ml-2 flex items-center gap-1.5 rounded-sm border-[1.5px] border-sheet/40 px-2.5 py-1 font-bold text-brass hover:bg-white/10"
              >
                <Undo2 aria-hidden size={14} strokeWidth={2.5} /> Batalkan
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
      <div className="grid grid-cols-[minmax(0,1fr)_420px] items-end gap-12">
        <div className="space-y-4">
          <Skeleton className="h-4 w-52" />
          <Skeleton className="h-12 w-[560px]" />
          <Skeleton className="h-5 w-[480px]" />
        </div>
        <Skeleton className="h-[260px] w-full rounded-md" />
      </div>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)_448px] gap-8">
        <div className="rounded-md border-[1.5px] border-ink/15">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-b-[1.5px] border-ink/10 px-5 py-5">
              <Skeleton className="size-[34px]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-5 w-96" />
                <Skeleton className="h-3.5 w-72" />
              </div>
              <Skeleton className="h-6 w-28" />
            </div>
          ))}
        </div>
        <Skeleton className="h-[480px] w-full rounded-md" />
      </div>
    </div>
  );
}
