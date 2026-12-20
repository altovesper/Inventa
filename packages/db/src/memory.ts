import {
  type DailyTask,
  type Forecast,
  type IsoDate,
  type TaskProduct,
  addDays,
  dailyTasks,
  forecast,
  summarize,
} from "@inventa/domain";
import type { SeedRows } from "./seed/generate";

// The same read models as queries.ts, computed from seed rows in memory.
// The mobile app has no Postgres, so this is its "database". A test keeps
// both paths giving identical tasks for every tenant.

export type { SeedRows } from "./seed/generate";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
/** Calendar day in Asia/Jakarta, which has no daylight saving. */
export const wibDate = (t: Date | string): IsoDate => new Date(new Date(t).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
const utcDate = (t: Date | string): IsoDate => new Date(t).toISOString().slice(0, 10);
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export interface MemoryProduct extends TaskProduct {
  categoryName: string;
  supplierName: string | null;
  barcode: string | null;
  onHand: number;
  onOrder: number;
  stockValue: number;
  trackExpiry: boolean;
  forecast: Forecast;
}

export interface MemoryBatch {
  batchId: string;
  batchNo: string;
  productId: string;
  expiresOn: IsoDate;
  qty: number;
}

export interface MemoryView {
  tenant: { id: string; name: string; slug: string; accentColor: string; businessType: string };
  products: MemoryProduct[];
  batches: MemoryBatch[];
  tasks: DailyTask[];
  summary: ReturnType<typeof summarize>;
  stockValue: number;
}

export interface TenantSlice {
  rows: SeedRows;
  tenantId: string;
}

/** Rows of one tenant only: the in-memory stand-in for RLS. */
export function sliceTenant(rows: SeedRows, tenantId: string): SeedRows {
  const own = <T extends { tenantId?: string | null }>(list: T[]) => list.filter((r) => r.tenantId === tenantId);
  return {
    ...rows,
    tenants: rows.tenants.filter((t) => t.id === tenantId),
    memberships: own(rows.memberships),
    warehouses: own(rows.warehouses),
    categories: own(rows.categories),
    suppliers: own(rows.suppliers),
    products: own(rows.products),
    productUnits: own(rows.productUnits),
    batches: own(rows.batches),
    purchaseOrders: own(rows.purchaseOrders),
    purchaseOrderLines: own(rows.purchaseOrderLines),
    movements: own(rows.movements),
    movementLines: own(rows.movementLines),
    stocktakes: own(rows.stocktakes),
    stocktakeLines: own(rows.stocktakeLines),
    auditLogs: own(rows.auditLogs),
  };
}

/** Sold or used quantity per product per WIB day (the daily_demand view). */
export function dailyDemand(rows: SeedRows): Map<string, Map<IsoDate, number>> {
  const demandMovements = new Map(
    rows.movements
      .filter((m) => m.type === "issue" && (m.issueReason === "sale" || m.issueReason === "usage"))
      .map((m) => [m.id!, wibDate(m.occurredAt as Date)]),
  );
  const out = new Map<string, Map<IsoDate, number>>();
  for (const l of rows.movementLines) {
    const day = demandMovements.get(l.movementId);
    if (!day) continue;
    const m = out.get(l.productId) ?? new Map<IsoDate, number>();
    m.set(day, round3((m.get(day) ?? 0) - Number(l.qtyDelta)));
    out.set(l.productId, m);
  }
  return out;
}

export function buildView(rows: SeedRows, today: IsoDate, snoozes: ReadonlyMap<string, IsoDate> = new Map()): MemoryView {
  const tenant = rows.tenants[0];
  if (!tenant) throw new Error("Tidak ada usaha dalam data ini");

  const onHandBy = new Map<string, number>();
  const batchQty = new Map<string, number>();
  for (const l of rows.movementLines) {
    onHandBy.set(l.productId, round3((onHandBy.get(l.productId) ?? 0) + Number(l.qtyDelta)));
    if (l.batchId) batchQty.set(l.batchId, round3((batchQty.get(l.batchId) ?? 0) + Number(l.qtyDelta)));
  }

  // Moving-average purchase cost, from receipt lines (the product_costs view).
  const receipts = new Set(rows.movements.filter((m) => m.type === "receipt").map((m) => m.id!));
  const costAcc = new Map<string, { value: number; qty: number }>();
  for (const l of rows.movementLines) {
    if (!receipts.has(l.movementId)) continue;
    const acc = costAcc.get(l.productId) ?? { value: 0, qty: 0 };
    acc.value += Number(l.qtyDelta) * Number(l.unitCost ?? 0);
    acc.qty += Number(l.qtyDelta);
    costAcc.set(l.productId, acc);
  }
  const unitCostOf = (id: string) => {
    const acc = costAcc.get(id);
    return acc && acc.qty !== 0 ? Math.round((acc.value / acc.qty) * 100) / 100 : 0;
  };

  const demand = dailyDemand(rows);
  const windowStart = addDays(today, -28);
  const firstSaleBy = new Map<string, IsoDate>();
  for (const [productId, days] of demand) {
    const first = [...days.keys()].sort()[0];
    if (first) firstSaleBy.set(productId, first);
  }

  const shelfAcc = new Map<string, { sum: number; n: number }>();
  for (const b of rows.batches) {
    if (!b.expiresOn) continue;
    const days = (Date.parse(b.expiresOn as string) - Date.parse(utcDate(b.receivedAt as Date))) / 86_400_000;
    const acc = shelfAcc.get(b.productId) ?? { sum: 0, n: 0 };
    acc.sum += days;
    acc.n += 1;
    shelfAcc.set(b.productId, acc);
  }

  const openOrders = new Set(rows.purchaseOrders.filter((o) => o.status === "sent" || o.status === "partially_received").map((o) => o.id!));
  const onOrderBy = new Map<string, number>();
  for (const l of rows.purchaseOrderLines) {
    if (!openOrders.has(l.purchaseOrderId)) continue;
    const qty = (Number(l.qtyOrdered) - Number(l.qtyReceived ?? 0)) * Number(l.unitFactor ?? 1);
    onOrderBy.set(l.productId, (onOrderBy.get(l.productId) ?? 0) + qty);
  }

  const categories = new Map(rows.categories.map((c) => [c.id!, c.name]));
  const suppliers = new Map(rows.suppliers.map((s) => [s.id!, s]));
  const purchaseUnit = new Map(rows.productUnits.filter((u) => u.isPurchaseUnit).map((u) => [u.productId, u]));

  const products: MemoryProduct[] = rows.products
    .filter((p) => !p.archivedAt)
    .map((p) => {
      const supplier = p.supplierId ? suppliers.get(p.supplierId) : undefined;
      const leadTimeDays = p.leadTimeDays ?? supplier?.leadTimeDays ?? 2;
      const unit = purchaseUnit.get(p.id!);
      const factor = unit ? Number(unit.factor) : null;
      const onHand = onHandBy.get(p.id!) ?? 0;
      const unitCost = unitCostOf(p.id!);
      const ordered = onOrderBy.get(p.id!) ?? 0;
      const shelf = shelfAcc.get(p.id!);
      const shelfDays = shelf ? shelf.sum / shelf.n : undefined;
      const coverDays = shelfDays === undefined || shelfDays > 60 ? 14 : Math.max(1, Math.min(14, Math.floor(shelfDays / 2) - leadTimeDays));
      const recent = new Map([...(demand.get(p.id!) ?? new Map<IsoDate, number>())].filter(([d]) => d >= windowStart && d < today));
      return {
        id: p.id!,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode ?? null,
        baseUnit: p.baseUnit,
        sellPrice: Number(p.sellPrice),
        unitCost,
        supplierId: p.supplierId ?? null,
        supplierName: supplier?.name ?? null,
        categoryName: categories.get(p.categoryId) ?? "",
        leadTimeDays,
        safetyDays: p.safetyDays ?? 2,
        trackExpiry: p.trackExpiry ?? false,
        orderUnit: unit && factor ? { unit: unit.unit, factor } : null,
        onHand,
        onOrder: ordered,
        stockValue: Math.round(Math.max(0, onHand) * unitCost),
        forecast: forecast({
          today,
          onHand,
          dailyDemand: recent,
          firstSaleOn: firstSaleBy.get(p.id!) ?? null,
          leadTimeDays,
          safetyDays: p.safetyDays ?? 2,
          onOrder: ordered,
          coverDays,
          packSize: factor ?? 1,
        }),
      };
    })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const batches: MemoryBatch[] = rows.batches
    .filter((b) => b.expiresOn && (batchQty.get(b.id!) ?? 0) > 0)
    .map((b) => ({ batchId: b.id!, batchNo: b.batchNo, productId: b.productId, expiresOn: b.expiresOn as string, qty: batchQty.get(b.id!)! }));

  const approved = rows.stocktakes
    .filter((s) => s.status === "approved")
    .sort((a, b) => +new Date(a.approvedAt as Date) - +new Date(b.approvedAt as Date));
  const varianceBy = new Map<string, number[]>();
  for (const st of approved) {
    for (const l of rows.stocktakeLines) {
      if (l.stocktakeId !== st.id || l.countedQty === null || l.countedQty === undefined) continue;
      varianceBy.set(l.productId, [...(varianceBy.get(l.productId) ?? []), round3(Number(l.countedQty) - Number(l.systemQty))]);
    }
  }

  const tasks = dailyTasks({
    today,
    products,
    forecasts: new Map(products.map((p) => [p.id, p.forecast])),
    onHand: new Map(products.map((p) => [p.id, p.onHand])),
    batches,
    stocktakeVariances: varianceBy,
    onOpenOrder: new Set(products.filter((p) => p.onOrder > 0).map((p) => p.id)),
    snoozes,
    supplierNames: new Map(rows.suppliers.map((s) => [s.id!, s.name])),
  });

  return {
    tenant: { id: tenant.id!, name: tenant.name, slug: tenant.slug, accentColor: tenant.accentColor ?? "#0E6B61", businessType: tenant.businessType },
    products,
    batches,
    tasks,
    summary: summarize(tasks),
    stockValue: products.reduce((sum, p) => sum + p.stockValue, 0),
  };
}

export { DEMO_TODAY, HISTORY_DAYS, generateSeed } from "./seed/generate";
