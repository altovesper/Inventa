"use client";

import { type TodayView, withTenant } from "@inventa/db";
import {
  type DailyTask,
  type PurchaseOrderDraft,
  type ReorderTask,
  type TaskKind,
  addDays,
  taskDueLabel,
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
import Link from "next/link";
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
import { shelfInput } from "@/lib/shelf-input";
import { APP_WRAP, CartonGauge, PAGE_SIZE, PageBand, Pager, countWord } from "./stockroom";
import { Button, EmptyState, Kbd, Skeleton, buttonClass, cx } from "./ui";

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

export function TodayScreen() {
  const { tenant, today } = useTenant();
  const { user } = useData();
  const mutate = useTenantMutation();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [orderFor, setOrderFor] = useState<string | null>(null);
  // Phones show the task panel as a bottom sheet; wide screens always show it beside the list.
  const [sheetOpen, setSheetOpen] = useState(false);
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
    if (!sheetOpen) return;
    // Keep the page still behind the sheet on phones.
    const phone = window.matchMedia("(max-width: 1023px)").matches;
    if (phone) document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [sheetOpen]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(selected?.key ?? "")}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected?.key]);

  if (today.status !== "ready") return <TodaySkeleton />;
  const v = today.data;
  const selectedIndex = selected ? v.tasks.findIndex((t) => t.key === selected.key) : -1;
  const firstName = user.name.replace(/^apt\.\s*/, "").split(" ")[0]!;
  const lead = v.tasks[0];
  const pageOfSelected = selected ? Math.floor(tasks.findIndex((t) => t.key === selected.key) / PAGE_SIZE) : 0;
  const shown = tasks.slice(pageOfSelected * PAGE_SIZE, pageOfSelected * PAGE_SIZE + PAGE_SIZE);

  return (
    <MotionConfig reducedMotion="user">
      <PageBand
        title={
          v.summary.count === 0
            ? `Pagi, ${firstName}. Rak ${tenant.name} aman hari ini.`
            : `Pagi, ${firstName}. ${countWord(v.summary.count)} hal di rak ${tenant.name} perlu kamu urus.`
        }
        lede={
          v.summary.count === 0 ? (
            "Tidak ada yang perlu dipesan, ditarik dari rak, atau dihitung ulang. Cek lagi besok pagi."
          ) : (
            <>
              <p>
                Kalau dibiarkan, sekitar <strong className="font-bold text-price tabular">{formatRupiah(v.summary.totalImpact)}</strong> hilang
                dari penjualan atau terbuang. Mulai dari nomor 1: {lead ? lead.title.charAt(0).toLowerCase() + lead.title.slice(1) : ""}.
              </p>
              <p className="mt-3 hidden flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-cream-dim md:flex">
                <span className="flex items-center gap-1.5">
                  <Kbd onDark>J</Kbd>
                  <Kbd onDark>K</Kbd> pilih
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd onDark>Enter</Kbd> kerjakan
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd onDark>T</Kbd> tunda sampai besok
                </span>
                <Link href={`/app/${tenant.slug}/panduan`} className="font-semibold text-cream underline underline-offset-4 hover:text-price">
                  Baru di sini? Baca panduan
                </Link>
              </p>
            </>
          )
        }
        aside={
          <>
            Tanggal demo dikunci
            <span className="block font-mono text-[15px] font-semibold text-cream">{formatDate(v.today, { weekday: true })}</span>
            agar data demo selalu sama
          </>
        }
        shelf={{
          ...shelfInput(v),
          selectedKey: selected?.key ?? null,
          onSelect: (key) => {
            setFilter("all");
            setSelectedKey(key);
            setOrderFor(null);
            setSheetOpen(true);
          },
          label: `Rak ${tenant.name}. ${v.tasks.length} barang bertanda tugas, nomor sesuai daftar kerja.`,
        }}
      />

      <div className={cx(APP_WRAP, "pt-7")}>
        {tasks.length === 0 ? (
          <EmptyState
            title={filter === "all" ? "Tidak ada yang perlu diurus" : "Tidak ada tugas jenis ini"}
            body={
              filter === "all"
                ? "Stok cukup sampai pesanan berikutnya, tidak ada batch yang hampir kedaluwarsa, dan opname terakhir cocok dengan catatan."
                : "Semua tugas jenis ini sudah dikerjakan atau ditunda."
            }
            action={filter === "all" ? null : <Button onClick={() => setFilter("all")}>Tampilkan semua tugas</Button>}
          />
        ) : (
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_448px]">
            <section className="sheet overflow-hidden" aria-labelledby="daftar-kerja">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 pb-3 pt-4">
                <h2 id="daftar-kerja" className="text-[22px] font-bold">
                  Daftar kerja
                </h2>
                <KindFilter view={v} filter={filter} onFilter={(f) => (setFilter(f), setOrderFor(null), setSelectedKey(null))} />
                <span className="text-[13px] text-muted tabular sm:ml-auto">
                  Nilai stok {formatRupiahShort(v.stockValue)}, {formatNumber(v.products.length)} produk
                </span>
              </div>
              <ol ref={listRef} aria-label="Tugas hari ini" className="border-t border-line">
                <AnimatePresence initial={false}>
                  {shown.map((task) => (
                    <TaskRow
                      key={task.key}
                      task={task}
                      index={v.tasks.indexOf(task)}
                      today={v.today}
                      product={v.products.find((p) => p.id === task.productId)!}
                      selected={task.key === selected?.key}
                      onSelect={() => {
                        setSelectedKey(task.key);
                        setOrderFor(null);
                        setSheetOpen(true);
                      }}
                    />
                  ))}
                </AnimatePresence>
                {Array.from({ length: tasks.length > PAGE_SIZE ? PAGE_SIZE - shown.length : 0 }, (_, i) => (
                  <li key={`pad-${i}`} aria-hidden className="h-[118px] border-b border-line-soft sm:h-[92px]" />
                ))}
              </ol>
              <Pager
                page={pageOfSelected}
                total={tasks.length}
                noun="tugas"
                onPage={(p) => {
                  setSelectedKey(tasks[p * PAGE_SIZE]?.key ?? null);
                  setOrderFor(null);
                }}
              />
            </section>

            {sheetOpen ? (
              <button type="button" aria-label="Tutup panel tugas" onClick={() => setSheetOpen(false)} className="fixed inset-0 z-40 bg-ink/45 lg:hidden" />
            ) : null}
            <aside
              aria-label="Panel tugas"
              className={cx(
                "lg:sticky lg:top-[84px]",
                "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:max-h-[90dvh] max-lg:overflow-y-auto max-lg:rounded-t-[10px] max-lg:bg-sheet max-lg:pb-[env(safe-area-inset-bottom)] max-lg:shadow-[0_-18px_40px_-18px_#0a1f1b80]",
                !sheetOpen && "max-lg:hidden",
              )}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between bg-sheet px-5 pb-1 pt-2.5 lg:hidden">
                <span aria-hidden className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-[2px] bg-ink/20" />
                <span className="pt-3 text-[13px] font-semibold text-muted">Tugas {selectedIndex + 1} dari {v.tasks.length}</span>
                <button type="button" onClick={() => setSheetOpen(false)} className="mt-2 flex h-11 items-center px-2 text-[14px] font-semibold text-teal">
                  Tutup
                </button>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                {selected && orderFor !== null ? (
                  <OrderPanel
                    key={`order-${orderFor}`}
                    view={v}
                    supplierId={orderFor}
                    senderName={firstName}
                    onClose={() => setOrderFor(null)}
                    onSent={(number, orderId) => {
                      setSheetOpen(false);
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
      </div>

      <ToastView toast={toast} onDone={() => setToast(null)} />
    </MotionConfig>
  );
}

/** Kinds of task as plain text tabs with their count; picking one filters the list. */
function KindFilter({ view, filter, onFilter }: { view: TodayView; filter: Filter; onFilter: (f: Filter) => void }) {
  const items: { key: Filter; label: string; count: number; tone: string }[] = [
    { key: "all", label: "Semua", count: view.tasks.length, tone: "text-ink" },
    ...KIND_ORDER.map((kind) => ({ key: kind as Filter, label: KIND[kind].label, count: view.tasks.filter((t) => t.kind === kind).length, tone: KIND[kind].text })),
  ];
  return (
    <div role="group" aria-label="Saring menurut jenis tugas" className="flex flex-wrap gap-x-1">
      {items.map((it) => {
        const active = filter === it.key;
        return (
          <button
            key={it.key}
            type="button"
            aria-pressed={active}
            disabled={it.count === 0}
            onClick={() => onFilter(active && it.key !== "all" ? "all" : it.key)}
            className={cx(
              "flex h-11 items-center gap-1.5 border-b-2 px-2 text-[13.5px] transition-colors disabled:opacity-40 md:h-9",
              active ? "border-ink font-bold text-ink" : "border-transparent text-muted enabled:hover:text-ink",
            )}
          >
            {it.label}
            <span className={cx("font-mono text-[12px] tabular", it.key === "all" ? "text-faint" : it.tone)}>{it.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function TaskRow({
  task,
  index,
  today,
  product,
  selected,
  onSelect,
}: {
  task: DailyTask;
  index: number;
  today: string;
  product: TodayView["products"][number];
  selected: boolean;
  onSelect: () => void;
}) {
  const kind = KIND[task.kind];
  const due = taskDueLabel(task, today);
  const [amount, ...rest] = task.impactLabel.split(" ");
  return (
    <motion.li
      layout="position"
      data-key={task.key}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
      className="overflow-hidden border-b border-line-soft"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className={cx(
          "relative grid h-[118px] w-full grid-cols-[50px_minmax(0,1fr)] items-center gap-x-3 pl-4 pr-4 text-left transition-colors duration-150 sm:h-[92px] sm:grid-cols-[58px_minmax(0,1fr)_auto] sm:gap-4 sm:pl-5 sm:pr-6",
          selected ? "bg-[#f6efe1]" : "hover:bg-paper/50",
        )}
      >
        {selected ? <span aria-hidden className={cx("absolute inset-y-0 left-0 w-1", kind.bar)} /> : null}
        <span className="relative h-[46px] w-[52px]">
          <CartonGauge
            product={{ onHand: product.onHand, daysLeft: product.forecast.daysLeft }}
            tint={task.kind === "expiry" ? "#e7c46a" : task.kind === "recount" ? "#a9b4c6" : undefined}
            className="absolute bottom-0 right-0"
          />
          <span aria-hidden className={cx("absolute -left-1 -top-3 font-hand text-[24px] font-bold leading-none", selected || index === 0 ? "text-rust" : "text-ink")}>
            {index + 1}
          </span>
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2.5">
            <span className={cx("stamp", kind.text)}>{kind.label}</span>
            <span className={cx("flex items-center gap-1 whitespace-nowrap text-[12.5px]", due.late ? "font-bold text-rust" : "font-semibold text-muted")}>
              {due.late ? <Clock3 aria-hidden size={13} strokeWidth={2.5} /> : null}
              {due.text}
            </span>
          </span>
          <span className="mt-1 block truncate font-display text-[17px] font-bold leading-6 sm:text-[19px]">{task.title}</span>
          <span className="mt-0.5 block truncate text-[13.5px] text-muted">{task.detail}</span>
          <span className="mt-1 flex items-baseline gap-1.5 sm:hidden">
            <span className="font-display text-[18px] font-bold tabular">{amount}</span>
            <span className="truncate text-[12px] text-muted">{rest.join(" ")}</span>
          </span>
        </span>
        <span className="hidden text-right sm:block">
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
      <div className="flex items-start gap-3 border-b border-line px-6 pb-4 pt-5">
        <span aria-hidden className={cx("font-hand text-[34px] font-bold leading-none", index === 0 ? "text-rust" : "text-ink")}>
          {index + 1}
        </span>
        <div className="min-w-0">
          <p className={cx("stamp", kind.text)}>{kind.label}</p>
          <h2 className="mt-0.5 text-[24px] font-bold leading-7">{task.title}</h2>
        </div>
      </div>

      <div className="px-6 py-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-display text-[40px] font-bold leading-none tabular">{formatRupiah(task.impact)}</p>
            <p className="mt-2 text-[13.5px] text-muted">{task.impactLabel.split(" ").slice(1).join(" ")}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[11.5px] text-muted">{product.sku}</p>
            <p className="text-[13.5px]">
              Stok <strong className="tabular">{formatNumber(product.onHand)}</strong> {product.baseUnit}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2.5 border-y border-line py-4">
          {!canWrite ? (
            <p className="rounded-xs bg-paper px-3 py-2.5 text-[13px] leading-5 text-muted">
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
                <div className="flex h-12 flex-1 items-center rounded-xs border border-ink/50 bg-sheet focus-within:outline-3 focus-within:outline-brass">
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
              Tunda sampai besok <Kbd className="ml-1 max-md:hidden">T</Kbd>
            </Button>
          ) : null}
        </div>

        <h3 className="mt-5 font-display text-[17px] font-bold">Kenapa angka ini</h3>
        <ol className="mt-2.5 space-y-2.5">
          {task.why.map((line, i) => (
            <li key={i} className="grid grid-cols-[22px_1fr] gap-1.5 text-[13.5px] leading-[21px] text-muted">
              <span aria-hidden className="font-hand text-[18px] font-bold leading-[21px] text-ink">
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
    <figure className="mt-6 rounded-xs bg-paper/70 p-3.5">
      <figcaption className="flex items-baseline justify-between">
        <span className="text-[13px] font-bold">Terjual 28 hari terakhir</span>
        <span className="font-mono text-[11px] text-muted">
          {formatDate(from)} – {formatDate(addDays(today, -1))}
        </span>
      </figcaption>
      <div className="mt-3 flex h-16 items-end gap-[3px] border-b border-ink/60" aria-hidden>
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
    <motion.div {...panelMotion} className="slip overflow-hidden shadow-[0_0_0_1px_#e3dccb,0_14px_30px_-22px_#10231f80]">
      <div className="border-b-[1.5px] border-dashed border-[#c9c0aa] px-6 pb-4 pt-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-faint">Nota pesanan, {number}</p>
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
          Untuk {supplier.contactName}, datang paling lambat {formatDate(draft.expectedOn, { weekday: true })}
        </p>
      </div>

      <div className="px-6 py-5">
        <table className="w-full text-[13.5px]">
          <caption className="sr-only">Barang yang dipesan</caption>
          <thead>
            <tr className="border-b border-line">
              <th className="pb-1.5 text-left text-[12.5px] font-semibold text-muted">Barang</th>
              <th className="pb-1.5 text-right text-[12.5px] font-semibold text-muted">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {base.lines.map((l) => {
              const value = qty[l.productId] ?? l.qty;
              return (
                <tr key={l.productId} className="border-b border-line-soft">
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
                        className="flex size-8 items-center justify-center rounded-l-xs border border-ink/50 bg-sheet hover:bg-teal-soft"
                      >
                        <Minus size={14} strokeWidth={2.5} />
                      </button>
                      <span className="flex h-8 w-[76px] items-center justify-center border-y border-ink/50 bg-sheet font-bold tabular">
                        {formatNumber(value)} {l.unit}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${l.name}`}
                        onClick={() => setQty((q) => ({ ...q, [l.productId]: value + 1 }))}
                        className="flex size-8 items-center justify-center rounded-r-xs border border-ink/50 bg-sheet hover:bg-teal-soft"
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
          <span className="font-display text-[22px] font-bold tabular">{formatRupiah(estimate)}</span>
        </p>

        <div className="mt-5 rounded-[6px] bg-[#e7ddd0] p-3">
          <p className="mb-2 text-center text-[11.5px] text-[#6b6257]">Pratinjau pesan WhatsApp</p>
          <pre className="ml-5 max-h-[220px] overflow-y-auto whitespace-pre-wrap rounded-[6px] rounded-tr-none bg-[#d9f2c4] px-3.5 py-3 font-sans text-[13px] leading-5 shadow-[0_1px_0_#b8cfa6]">
            {message}
          </pre>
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
            WhatsApp hanya membuka draf; kamu yang menekan kirim.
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
            className="pointer-events-auto flex items-center gap-3 rounded-sm bg-ink py-2 pl-3 pr-2 text-[13.5px] text-sheet shadow-[var(--shadow-teal-lg)]"
          >
            <Check aria-hidden size={16} strokeWidth={2.75} className="shrink-0 text-brass" />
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
                className="ml-2 flex items-center gap-1.5 rounded-xs border border-sheet/40 px-2.5 py-1 font-bold text-price hover:bg-white/10"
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
      <div className="wall">
        <div className={cx(APP_WRAP, "space-y-3 pb-6 pt-7")}>
          <div className="h-10 w-[620px] max-w-full rounded-xs bg-white/10" />
          <div className="h-5 w-[480px] max-w-full rounded-xs bg-white/10" />
        </div>
        <div className="h-[110px] bg-black/15" />
        <div className="h-[26px] bg-steel" />
      </div>
      <div className={cx(APP_WRAP, "mt-7 grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_448px]")}>
        <div className="sheet">
          <div className="px-5 py-5">
            <Skeleton className="h-6 w-72" />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex h-[118px] items-center gap-4 border-t border-line-soft px-4 sm:h-[92px] sm:px-5">
              <Skeleton className="h-[44px] w-[46px]" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-32 max-w-full" />
                <Skeleton className="h-5 w-96 max-w-full" />
                <Skeleton className="h-3.5 w-72 max-w-full" />
              </div>
              <Skeleton className="hidden h-6 w-28 sm:block" />
            </div>
          ))}
        </div>
        <Skeleton className="h-[520px] w-full rounded-sm" />
      </div>
    </div>
  );
}
