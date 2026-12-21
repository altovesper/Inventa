import { type IsoDate, addDays, daysBetween } from "./dates";
import type { Forecast } from "./forecast";
import { formatDate, formatNumber, formatRupiah, weekdayName } from "./format";

// The "Hari ini" screen. Tasks are never stored: they are recomputed from
// stock, forecasts and batches every time, so they cannot drift from the
// ledger. Only snoozes are persisted.

export type TaskKind = "reorder" | "expiry" | "recount";

export interface TaskProduct {
  id: string;
  name: string;
  sku: string;
  baseUnit: string;
  sellPrice: number;
  /** Moving-average cost per base unit. */
  unitCost: number;
  supplierId: string | null;
  leadTimeDays: number;
  safetyDays: number;
  /** Purchase unit, e.g. { unit: "dus", factor: 40 }. */
  orderUnit: { unit: string; factor: number } | null;
}

export interface TaskBatch {
  batchId: string;
  batchNo: string;
  productId: string;
  expiresOn: IsoDate;
  qty: number;
}

export interface TaskInput {
  today: IsoDate;
  products: readonly TaskProduct[];
  forecasts: ReadonlyMap<string, Forecast>;
  onHand: ReadonlyMap<string, number>;
  batches: readonly TaskBatch[];
  /** Variance of each approved stocktake per product, oldest first. */
  stocktakeVariances: ReadonlyMap<string, readonly number[]>;
  /** Products already on a sent purchase order. */
  onOpenOrder: ReadonlySet<string>;
  /** task key -> snoozed until (inclusive). */
  snoozes: ReadonlyMap<string, IsoDate>;
  supplierNames: ReadonlyMap<string, string>;
}

interface TaskBase {
  key: string;
  kind: TaskKind;
  productId: string;
  title: string;
  detail: string;
  dueOn: IsoDate;
  /** Rupiah at stake if nothing is done. Sorting key. */
  impact: number;
  impactLabel: string;
  /** Plain-language steps behind the numbers, for the "Kenapa?" panel. */
  why: string[];
}

export interface ReorderTask extends TaskBase {
  kind: "reorder";
  supplierId: string | null;
  suggestedQty: number;
  /** Days the shelf will be empty even if ordered today. */
  emptyDaysIfOrderedToday: number;
}

export interface ExpiryTask extends TaskBase {
  kind: "expiry";
  batchId: string;
  batchNo: string;
  qtyAtRisk: number;
  /** Already past its date: pull it, do not sell it. */
  expired: boolean;
}

export interface RecountTask extends TaskBase {
  kind: "recount";
}

export type DailyTask = ReorderTask | ExpiryTask | RecountTask;

export const EXPIRY_WINDOW_DAYS = 7;

export function dailyTasks(input: TaskInput): DailyTask[] {
  const tasks: DailyTask[] = [
    ...reorderTasks(input),
    ...expiryTasks(input),
    ...recountTasks(input),
  ].filter((t) => {
    const until = input.snoozes.get(t.key);
    return until === undefined || until < input.today;
  });

  return tasks.sort((a, b) => b.impact - a.impact || a.dueOn.localeCompare(b.dueOn) || a.key.localeCompare(b.key));
}

function reorderTasks({ today, products, forecasts, onOpenOrder, supplierNames }: TaskInput): ReorderTask[] {
  const out: ReorderTask[] = [];
  for (const p of products) {
    const f = forecasts.get(p.id);
    if (!f || f.reorderBy === null || f.stockoutOn === null || f.reorderBy > today) continue;
    if (onOpenOrder.has(p.id) || f.suggestedQty <= 0) continue;

    const arrival = addDays(today, p.leadTimeDays);
    const emptyDaysIfOrderedToday = Math.max(0, daysBetween(f.stockoutOn, arrival));
    // If nobody acts, the shelf is noticed empty on stockout day and stays
    // empty for a full lead time.
    const emptyDays = Math.max(1, p.leadTimeDays);
    const impact = Math.round(f.avgDailyDemand * emptyDays * p.sellPrice);

    const supplier = p.supplierId ? supplierNames.get(p.supplierId) : undefined;
    const qty = describeQty(f.suggestedQty, p);
    const daysLeft = f.daysLeft ?? 0;

    out.push({
      key: `reorder:${p.id}`,
      kind: "reorder",
      productId: p.id,
      supplierId: p.supplierId,
      suggestedQty: f.suggestedQty,
      emptyDaysIfOrderedToday,
      title: `Pesan ${qty} ${p.name}`,
      detail: [
        supplier ? `ke ${supplier}` : "pemasok belum diatur",
        daysLeft <= 0 ? "stok sudah habis" : `habis ${weekdayName(f.stockoutOn)}, ${formatDate(f.stockoutOn)}`,
      ].join(" · "),
      dueOn: f.reorderBy,
      impact,
      impactLabel: `${formatRupiah(impact)} penjualan hilang bila terlambat`,
      why: [
        `Rata-rata terjual ${formatNumber(f.avgDailyDemand)} ${p.baseUnit} per hari (28 hari terakhir, hari terbaru lebih berbobot).`,
        daysLeft <= 0
          ? `Stok sudah habis, jadi setiap hari tanpa barang adalah penjualan yang hilang.`
          : `Stok sekarang cukup untuk ${formatNumber(daysLeft)} hari, habis ${formatDate(f.stockoutOn, { weekday: true })}.`,
        `Pemasok butuh ${p.leadTimeDays} hari, ditambah cadangan ${p.safetyDays} hari, jadi harus dipesan paling lambat ${formatDate(f.reorderBy, { weekday: true })}.`,
        emptyDaysIfOrderedToday > 0
          ? `Walau dipesan hari ini, rak tetap kosong sekitar ${emptyDaysIfOrderedToday} hari.`
          : `Bila dipesan hari ini, barang datang sebelum habis.`,
        `Jumlah saran menutup ${p.leadTimeDays + p.safetyDays + f.coverDays} hari penjualan, dibulatkan ke ${p.orderUnit ? p.orderUnit.unit : p.baseUnit} utuh.`,
      ],
    });
  }
  return out;
}

function expiryTasks({ today, products, forecasts, batches }: TaskInput): ExpiryTask[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const out: ExpiryTask[] = [];

  // Earlier-expiring batches of the same product sell first (FEFO), so a
  // later batch only gets the demand left over after them.
  const sorted = [...batches].filter((b) => b.qty > 0).sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
  const consumedBefore = new Map<string, number>();

  for (const b of sorted) {
    const p = byId.get(b.productId);
    if (!p) continue;
    const daysToExpiry = daysBetween(today, b.expiresOn);
    const demand = forecasts.get(p.id)?.avgDailyDemand ?? 0;
    const ahead = consumedBefore.get(p.id) ?? 0;
    consumedBefore.set(p.id, ahead + b.qty);
    if (daysToExpiry > EXPIRY_WINDOW_DAYS) continue;

    const sellable = Math.max(0, demand * Math.max(0, daysToExpiry) - ahead);
    // Whole-unit batches (pcs, botol) round to whole units; kg and litres to one decimal.
    const precision = Number.isInteger(b.qty) ? 1 : 10;
    const qtyAtRisk = daysToExpiry < 0 ? b.qty : Math.max(0, Math.round((b.qty - sellable) * precision) / precision);
    if (qtyAtRisk <= 0) continue;

    const impact = Math.round(qtyAtRisk * p.unitCost);
    const expired = daysToExpiry < 0;
    out.push({
      key: `expiry:${b.batchId}`,
      kind: "expiry",
      productId: p.id,
      batchId: b.batchId,
      batchNo: b.batchNo,
      qtyAtRisk,
      expired,
      title: expired
        ? `Tarik ${p.name} batch ${b.batchNo} dari rak`
        : `Keluarkan ${p.name} batch ${b.batchNo} lebih dulu`,
      detail: expired
        ? `kedaluwarsa ${formatDate(b.expiresOn)} · ${formatNumber(b.qty)} ${p.baseUnit} masih tercatat`
        : `kedaluwarsa ${daysToExpiry === 0 ? "hari ini" : `${daysToExpiry} hari lagi`} · ${formatNumber(qtyAtRisk)} dari ${formatNumber(b.qty)} ${p.baseUnit} diperkirakan tidak terjual`,
      dueOn: expired ? today : b.expiresOn,
      impact,
      impactLabel: `${formatRupiah(impact)} modal bisa terbuang`,
      why: expired
        ? [
            `Batch ${b.batchNo} kedaluwarsa ${formatDate(b.expiresOn, { weekday: true })} dan masih tercatat ${formatNumber(b.qty)} ${p.baseUnit}.`,
            `Barang kedaluwarsa tidak dialokasikan ke penjualan. Catat sebagai stok keluar dengan alasan "kedaluwarsa" atau retur ke pemasok.`,
          ]
        : [
            `Batch ${b.batchNo} kedaluwarsa ${formatDate(b.expiresOn, { weekday: true })}, ${daysToExpiry} hari lagi.`,
            `Dengan penjualan ${formatNumber(demand)} ${p.baseUnit} per hari${ahead > 0 ? ` dan ${formatNumber(ahead)} ${p.baseUnit} dari batch yang lebih tua keluar duluan` : ""}, sekitar ${formatNumber(qtyAtRisk)} ${p.baseUnit} tidak akan terjual tepat waktu.`,
            `Nilai modalnya ${formatRupiah(impact)} (harga pokok ${formatRupiah(p.unitCost)} per ${p.baseUnit}). Pertimbangkan diskon atau pajang di depan.`,
          ],
    });
  }
  return out;
}

function recountTasks({ today, products, onHand, stocktakeVariances }: TaskInput): RecountTask[] {
  const out: RecountTask[] = [];
  for (const p of products) {
    const qty = onHand.get(p.id) ?? 0;
    const variances = stocktakeVariances.get(p.id) ?? [];
    const lastTwo = variances.slice(-2);
    const repeated = lastTwo.length === 2 && lastTwo.every((v) => v !== 0);
    if (qty >= 0 && !repeated) continue;

    const lastVariance = variances.at(-1) ?? qty;
    const impact = Math.round(Math.abs(lastVariance) * p.unitCost);
    out.push({
      key: `recount:${p.id}`,
      kind: "recount",
      productId: p.id,
      title: `Hitung ulang ${p.name}`,
      detail:
        qty < 0
          ? `stok tercatat ${formatNumber(qty)} ${p.baseUnit}, tidak mungkin negatif`
          : `selisih di ${lastTwo.length} opname terakhir: ${lastTwo.map((v) => signed(v)).join(" dan ")} ${p.baseUnit}`,
      dueOn: today,
      impact,
      impactLabel: `${formatRupiah(impact)} selisih terakhir`,
      why:
        qty < 0
          ? [
              `Buku besar mencatat ${formatNumber(qty)} ${p.baseUnit}. Biasanya ada barang masuk yang belum dicatat.`,
              `Hitung fisik lalu setujui selisihnya agar prakiraan kembali benar.`,
            ]
          : [
              `Dua opname berturut-turut menemukan selisih (${lastTwo.map((v) => signed(v)).join(", ")} ${p.baseUnit}).`,
              `Selisih yang berulang biasanya berarti ada pengeluaran yang tidak dicatat, salah satuan, atau kehilangan.`,
            ],
    });
  }
  return out;
}

function describeQty(baseQty: number, p: TaskProduct): string {
  if (p.orderUnit && p.orderUnit.factor > 1 && baseQty % p.orderUnit.factor === 0) {
    return `${formatNumber(baseQty / p.orderUnit.factor)} ${p.orderUnit.unit}`;
  }
  return `${formatNumber(baseQty)} ${p.baseUnit}`;
}

const signed = (n: number) => (n > 0 ? `+${formatNumber(n)}` : formatNumber(n));

export interface TaskSummary {
  count: number;
  totalImpact: number;
  byKind: Record<TaskKind, number>;
}

export function summarize(tasks: readonly DailyTask[]): TaskSummary {
  const byKind: Record<TaskKind, number> = { reorder: 0, expiry: 0, recount: 0 };
  for (const t of tasks) byKind[t.kind]++;
  return { count: tasks.length, totalImpact: tasks.reduce((s, t) => s + t.impact, 0), byKind };
}

/**
 * Short due line for a task, shared by web and mobile so both say the same
 * words. `late` marks the ones to show in the alert color.
 */
export function taskDueLabel(task: DailyTask, today: IsoDate): { text: string; late: boolean } {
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
