import { type IsoDate, addDays, daysBetween, formatDate, orderNumber } from "@inventa/domain";
import { type MemoryView, type SeedRows, wibDate } from "@inventa/db/memory";

export interface OpenOrder {
  id: string;
  number: string;
  supplierName: string;
  expectedOn: IsoDate | null;
  status: string;
  lines: {
    id: string;
    productId: string;
    name: string;
    sku: string;
    unit: string;
    factor: number;
    ordered: number;
    remaining: number;
    /** Per base unit, like the seed. */
    unitCost: number;
    trackExpiry: boolean;
  }[];
}

export function openOrders(rows: SeedRows, view: MemoryView): OpenOrder[] {
  const suppliers = new Map(rows.suppliers.map((s) => [s.id!, s.name]));
  const products = new Map(view.products.map((p) => [p.id, p]));
  return rows.purchaseOrders
    .filter((o) => o.status === "sent" || o.status === "partially_received")
    .map((o) => ({
      id: o.id!,
      number: o.number,
      supplierName: suppliers.get(o.supplierId) ?? "Pemasok",
      expectedOn: (o.expectedOn as string | null) ?? null,
      status: o.status!,
      lines: rows.purchaseOrderLines
        .filter((l) => l.purchaseOrderId === o.id)
        .map((l) => {
          const p = products.get(l.productId);
          return {
            id: l.id!,
            productId: l.productId,
            name: p?.name ?? "Produk",
            sku: p?.sku ?? "",
            unit: l.unit,
            factor: Number(l.unitFactor ?? 1),
            ordered: Number(l.qtyOrdered),
            remaining: Number(l.qtyOrdered) - Number(l.qtyReceived ?? 0),
            unitCost: Number(l.unitCostEstimate ?? p?.unitCost ?? 0),
            trackExpiry: p?.trackExpiry ?? false,
          };
        })
        .filter((l) => l.remaining > 0),
    }))
    .filter((o) => o.lines.length > 0)
    .sort((a, b) => (a.expectedOn ?? "9999").localeCompare(b.expectedOn ?? "9999") || a.number.localeCompare(b.number));
}

export function movementLabel(type: string, reason?: string | null): string {
  if (type === "receipt") return "Barang masuk";
  if (type === "issue") {
    if (reason === "sale") return "Penjualan";
    if (reason === "usage") return "Pemakaian";
    if (reason === "damaged") return "Rusak";
    if (reason === "expired") return "Kedaluwarsa";
    return "Barang keluar";
  }
  if (type === "stocktake") return "Koreksi opname";
  if (type === "reversal") return "Pembatalan";
  if (type === "adjustment") return "Penyesuaian";
  return "Transfer";
}

export interface CardRow {
  id: string;
  date: IsoDate;
  label: string;
  reference: string | null;
  delta: number;
  balance: number;
  local: boolean;
}

/** Kartu stok: every movement of one product with its running balance, newest first. */
export function stockCard(rows: SeedRows, productId: string, limit = 40): CardRow[] {
  const movements = new Map(rows.movements.map((m) => [m.id!, m]));
  const perMovement = new Map<string, number>();
  for (const l of rows.movementLines) {
    if (l.productId !== productId) continue;
    perMovement.set(l.movementId, (perMovement.get(l.movementId) ?? 0) + Number(l.qtyDelta));
  }
  const ordered = [...perMovement.entries()]
    .map(([id, delta]) => ({ m: movements.get(id)!, delta }))
    .sort((a, b) => +new Date(a.m.occurredAt as Date) - +new Date(b.m.occurredAt as Date));
  let balance = 0;
  const out: CardRow[] = ordered.map(({ m, delta }) => {
    balance = Math.round((balance + delta) * 1000) / 1000;
    return {
      id: m.id!,
      date: wibDate(m.occurredAt as Date),
      label: movementLabel(m.type, m.issueReason),
      reference: m.reference ?? null,
      delta: Math.round(delta * 1000) / 1000,
      balance,
      local: m.id!.startsWith("mv-"),
    };
  });
  return out.reverse().slice(0, limit);
}

/** Typical shelf life from past batches, for a sensible default expiry date. */
export function defaultExpiry(rows: SeedRows, productId: string, today: IsoDate): IsoDate {
  const spans = rows.batches
    .filter((b) => b.productId === productId && b.expiresOn)
    .map((b) => (Date.parse(b.expiresOn as string) - Date.parse(wibDate(b.receivedAt as Date))) / 86_400_000);
  const days = spans.length ? Math.round(spans.reduce((a, b) => a + b, 0) / spans.length) : 30;
  return addDays(today, Math.max(1, days));
}

export function nextOrderNumber(rows: SeedRows): string {
  const max = rows.purchaseOrders.reduce((acc, o) => Math.max(acc, Number(o.number.split("-").at(-1)) || 0), 0);
  return orderNumber(2026, max + 1);
}

export function newBatchNo(sku: string, today: IsoDate, taken: ReadonlySet<string>): string {
  const stem = `${sku.split("-")[0]}-${today.slice(5, 7)}${today.slice(8, 10)}`;
  for (let i = 0; i < 26; i++) {
    const candidate = `${stem}${String.fromCharCode(65 + i)}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${stem}-${taken.size}`;
}

export function arrivalLabel(expectedOn: string | null, today: string): { text: string; late: boolean } {
  if (!expectedOn) return { text: "Tanggal datang belum ada", late: false };
  const d = daysBetween(today, expectedOn);
  if (d < 0) return { text: `Terlambat ${-d} hari`, late: true };
  if (d === 0) return { text: "Datang hari ini", late: false };
  if (d === 1) return { text: "Datang besok", late: false };
  return { text: `Datang ${formatDate(expectedOn)}`, late: false };
}
