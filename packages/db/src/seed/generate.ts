import { type IsoDate, addDays, allocateFefo, dayOfWeek, orderNumber, whatsappMessage } from "@inventa/domain";
import type * as s from "../schema";
import { type ProductSpec, type TenantSpec, tenants as tenantSpecs, users as userSpecs } from "./catalog";

// Deterministic: the same seed always yields byte-identical rows, so demo
// screenshots never change. 90 days of trading are simulated forward with a
// simple reorder policy, then a few situations are staged for the demo day.

export const DEMO_TODAY: IsoDate = "2026-12-21";
export const HISTORY_DAYS = 90;
const SEED = 20261221;

type Insert<T extends { $inferInsert: unknown }> = T["$inferInsert"];
export interface SeedRows {
  tenants: Insert<typeof s.tenants>[];
  users: Insert<typeof s.users>[];
  memberships: Insert<typeof s.memberships>[];
  warehouses: Insert<typeof s.warehouses>[];
  categories: Insert<typeof s.categories>[];
  suppliers: Insert<typeof s.suppliers>[];
  products: Insert<typeof s.products>[];
  productUnits: Insert<typeof s.productUnits>[];
  batches: Insert<typeof s.batches>[];
  purchaseOrders: Insert<typeof s.purchaseOrders>[];
  purchaseOrderLines: Insert<typeof s.purchaseOrderLines>[];
  movements: Insert<typeof s.movements>[];
  movementLines: Insert<typeof s.movementLines>[];
  stocktakes: Insert<typeof s.stocktakes>[];
  stocktakeLines: Insert<typeof s.stocktakeLines>[];
  auditLogs: Insert<typeof s.auditLogs>[];
}

/** mulberry32: tiny, fast, good enough for fake sales. */
class Rng {
  constructor(private state: number) {}
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  poisson(mean: number): number {
    if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * this.normal()));
    const limit = Math.exp(-mean);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= this.next();
    } while (p > limit);
    return k - 1;
  }
  normal(): number {
    const u = 1 - this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next());
  }
}

/** UUID v7 from a timestamp, with seeded random bits instead of crypto. */
function uuidv7(ms: number, rng: Rng): string {
  const hex = (n: number, len: number) => Math.floor(n).toString(16).padStart(len, "0");
  const time = hex(ms, 12);
  const r = () => rng.int(0, 0xffff);
  return [
    time.slice(0, 8),
    time.slice(8, 12),
    `7${hex(r() & 0xfff, 3)}`,
    hex((r() & 0x3fff) | 0x8000, 4),
    hex(r(), 4) + hex(r(), 4) + hex(r(), 4),
  ].join("-");
}

/** Wall-clock time in WIB. */
const at = (date: IsoDate, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);
const round3 = (n: number) => Math.round(n * 1000) / 1000;

interface Lot {
  batchId: string | null;
  batchNo: string;
  expiresOn: IsoDate | null;
  receivedAt: string;
  qty: number;
}

interface PendingOrder {
  poId: string;
  supplierKey: string;
  arrival: IsoDate;
  lines: { product: ProductSpec; baseQty: number }[];
}

export function generateSeed(): SeedRows {
  const rng = new Rng(SEED);
  const rows: SeedRows = {
    tenants: [],
    users: [],
    memberships: [],
    warehouses: [],
    categories: [],
    suppliers: [],
    products: [],
    productUnits: [],
    batches: [],
    purchaseOrders: [],
    purchaseOrderLines: [],
    movements: [],
    movementLines: [],
    stocktakes: [],
    stocktakeLines: [],
    auditLogs: [],
  };
  const setupTime = at("2026-09-01", "09:00");
  const newId = (time: Date = setupTime) => uuidv7(time.getTime(), rng);

  const userIds = new Map<string, string>();
  for (const u of userSpecs) {
    const id = newId();
    userIds.set(u.key, id);
    rows.users.push({ id, email: u.email, name: u.name, createdAt: setupTime });
  }

  for (const spec of tenantSpecs) simulateTenant(spec, rows, rng, newId, userIds, setupTime);
  return rows;
}

function simulateTenant(
  spec: TenantSpec,
  rows: SeedRows,
  rng: Rng,
  newId: (time?: Date) => string,
  userIds: Map<string, string>,
  setupTime: Date,
) {
  const tenantId = newId();
  rows.tenants.push({
    id: tenantId,
    name: spec.name,
    slug: spec.slug,
    businessType: spec.businessType,
    accentColor: spec.accentColor,
    createdAt: setupTime,
    updatedAt: setupTime,
  });

  const memberId = (role: string) => {
    const m = spec.members.find((x) => x.role === role) ?? spec.members[0]!;
    return userIds.get(m.user)!;
  };
  const owner = memberId("owner");
  const staff = memberId(spec.members.some((m) => m.role === "warehouse_staff") ? "warehouse_staff" : "manager");
  const counter = memberId(spec.members.some((m) => m.role === "manager") ? "manager" : "owner");

  for (const m of spec.members) {
    rows.memberships.push({ id: newId(), tenantId, userId: userIds.get(m.user)!, role: m.role, createdAt: setupTime, updatedAt: setupTime });
  }

  const warehouseId = newId();
  for (const [i, w] of spec.warehouses.entries()) {
    rows.warehouses.push({ id: i === 0 ? warehouseId : newId(), tenantId, code: w.code, name: w.name, isDefault: i === 0 });
  }

  const categoryIds = new Map(spec.categories.map((c) => [c, newId()]));
  for (const [name, id] of categoryIds) rows.categories.push({ id, tenantId, name });

  const supplierIds = new Map<string, string>();
  for (const sup of spec.suppliers) {
    const id = newId();
    supplierIds.set(sup.key, id);
    rows.suppliers.push({
      id,
      tenantId,
      name: sup.name,
      contactName: sup.contactName,
      whatsappPhone: sup.phone,
      leadTimeDays: sup.leadTimeDays,
      orderDays: sup.orderDays,
    });
  }
  const supplierOf = (p: ProductSpec) => spec.suppliers.find((x) => x.key === p.supplier)!;

  const productIds = new Map<string, string>();
  for (const p of spec.products) {
    const id = newId();
    productIds.set(p.key, id);
    rows.products.push({
      id,
      tenantId,
      categoryId: categoryIds.get(p.category)!,
      supplierId: supplierIds.get(p.supplier)!,
      sku: p.sku,
      barcode: barcodeFor(spec.key, p.sku),
      name: p.name,
      baseUnit: p.baseUnit,
      trackBatches: p.shelfLife !== undefined,
      trackExpiry: p.shelfLife !== undefined,
      minStock: Math.ceil(avgDemand(p) * 2),
      safetyDays: p.safetyDays ?? 2,
      sellPrice: p.sellPrice,
    });
    if (p.orderUnit) {
      rows.productUnits.push({ id: newId(), tenantId, productId: id, unit: p.orderUnit.unit, factor: p.orderUnit.factor, isPurchaseUnit: true });
    }
  }

  const lots = new Map<string, Lot[]>(spec.products.map((p) => [p.key, []]));
  const pending: PendingOrder[] = [];
  let poSeq = 0;
  let batchSeq = 0;

  const addMovement = (
    time: Date,
    m: Omit<Insert<typeof s.movements>, "id" | "tenantId" | "occurredAt" | "createdAt">,
  ) => {
    const id = newId(time);
    rows.movements.push({ id, tenantId, occurredAt: time, createdAt: time, ...m });
    return id;
  };
  const addLine = (movementId: string, time: Date, p: ProductSpec, batchId: string | null, qtyDelta: number) => {
    rows.movementLines.push({
      id: newId(time),
      tenantId,
      movementId,
      productId: productIds.get(p.key)!,
      batchId,
      warehouseId,
      qtyDelta: round3(qtyDelta),
      unitCost: p.cost,
      createdAt: time,
    });
  };

  /** Puts stock into a new batch (or the untracked pool) and records the line. */
  const receiveInto = (movementId: string, time: Date, date: IsoDate, p: ProductSpec, qty: number, expiresOn?: IsoDate) => {
    let batchId: string | null = null;
    let batchNo = "";
    let expiry: IsoDate | null = null;
    if (p.shelfLife !== undefined) {
      batchSeq++;
      batchId = newId(time);
      batchNo = `${p.sku.split("-")[0]}-${date.slice(5, 7)}${date.slice(8, 10)}${String.fromCharCode(65 + (batchSeq % 26))}`;
      expiry = expiresOn ?? addDays(date, p.shelfLife);
      rows.batches.push({ id: batchId, tenantId, productId: productIds.get(p.key)!, batchNo, expiresOn: expiry, receivedAt: time, createdAt: time });
    }
    lots.get(p.key)!.push({ batchId, batchNo, expiresOn: expiry, receivedAt: time.toISOString(), qty });
    addLine(movementId, time, p, batchId, qty);
  };

  /** Takes stock out first-expired-first-out; returns what was actually taken. */
  const takeOut = (movementId: string, time: Date, date: IsoDate, p: ProductSpec, qty: number): number => {
    const pool = lots.get(p.key)!;
    if (qty <= 0) return 0;
    const res = allocateFefo(
      pool.map((l, i) => ({ batchId: l.batchId ?? `pool-${i}`, batchNo: l.batchNo, expiresOn: l.expiresOn, receivedAt: l.receivedAt, qty: l.qty })),
      qty,
      date,
    );
    let taken = 0;
    for (const a of res.allocations) {
      const lot = pool.find((l, i) => (l.batchId ?? `pool-${i}`) === a.batchId)!;
      lot.qty = round3(lot.qty - a.qty);
      taken += a.qty;
      addLine(movementId, time, p, lot.batchId, -a.qty);
    }
    lots.set(p.key, pool.filter((l) => l.qty > 0));
    return round3(taken);
  };

  const onHand = (p: ProductSpec) => round3(lots.get(p.key)!.reduce((sum, l) => sum + l.qty, 0));
  const onOrder = (p: ProductSpec) =>
    pending.reduce((sum, o) => sum + o.lines.filter((l) => l.product.key === p.key).reduce((s2, l) => s2 + l.baseQty, 0), 0);

  const start = addDays(DEMO_TODAY, -HISTORY_DAYS);

  // Opening balance on the day the business started using Inventa.
  const openingTime = at(addDays(start, -1), "18:00");
  const opening = addMovement(openingTime, { type: "adjustment", createdBy: owner, note: "Saldo awal saat mulai memakai Inventa" });
  for (const p of spec.products) {
    const sup = supplierOf(p);
    const days = coverDays(p, sup.leadTimeDays, rng) + sup.leadTimeDays;
    receiveInto(opening, openingTime, addDays(start, -1), p, packRound(avgDemand(p) * days, p));
  }

  for (let date = start; date < DEMO_TODAY; date = addDays(date, 1)) {
    const ago = dayIndex(date, DEMO_TODAY);

    // Expired stock is written off each morning, except in the last two
    // days so the demo can show a batch that still needs pulling.
    if (ago > 2) {
      const expired = spec.products.filter((p) => lots.get(p.key)!.some((l) => l.expiresOn !== null && l.expiresOn < date && l.qty > 0));
      if (expired.length > 0) {
        const time = at(date, "07:30");
        const m = addMovement(time, { type: "issue", issueReason: "expired", createdBy: staff, note: "Buang barang kedaluwarsa" });
        for (const p of expired) {
          for (const lot of lots.get(p.key)!.filter((l) => l.expiresOn !== null && l.expiresOn < date)) {
            addLine(m, time, p, lot.batchId, -lot.qty);
            lot.qty = 0;
          }
          lots.set(p.key, lots.get(p.key)!.filter((l) => l.qty > 0));
        }
      }
    }

    // Deliveries arrive in the morning, one receipt per purchase order.
    for (const order of pending.filter((o) => o.arrival === date)) {
      const time = at(date, `0${8 + rng.int(0, 1)}:${String(rng.int(0, 5) * 10).padStart(2, "0")}`);
      const m = addMovement(time, {
        type: "receipt",
        supplierId: supplierIds.get(order.supplierKey)!,
        purchaseOrderId: order.poId,
        reference: `INV/${date.replace(/-/g, "").slice(2)}/${rng.int(100, 999)}`,
        createdBy: staff,
      });
      for (const l of order.lines) receiveInto(m, time, date, l.product, l.baseQty);
      const po = rows.purchaseOrders.find((x) => x.id === order.poId)!;
      po.status = "received";
      po.updatedAt = time;
      for (const line of rows.purchaseOrderLines.filter((x) => x.purchaseOrderId === order.poId)) {
        line.qtyReceived = line.qtyOrdered;
      }
      pending.splice(pending.indexOf(order), 1);
    }

    // Staged one-off receipts (wrong delivery, bulk promo buy).
    for (const p of spec.products.filter((x) => x.extraBatch && ago === x.extraBatch.receivedDaysAgo)) {
      const time = at(date, "10:15");
      const m = addMovement(time, {
        type: "receipt",
        supplierId: supplierIds.get(p.supplier)!,
        reference: `INV/${date.replace(/-/g, "").slice(2)}/${rng.int(100, 999)}`,
        createdBy: staff,
        note: p.extraBatch!.expiresInDays < 0 ? null : "Beli banyak karena harga promo",
      });
      receiveInto(m, time, date, p, p.extraBatch!.qty, addDays(DEMO_TODAY, p.extraBatch!.expiresInDays));
    }

    // The day's sales (or usage, for a cafe) posted at closing.
    const closing = at(date, "21:00");
    const sale = addMovement(closing, {
      type: "issue",
      issueReason: spec.issueReason,
      reference: spec.issueReason === "sale" ? `Kasir ${date}` : `Pemakaian dapur ${date}`,
      createdBy: counter,
    });
    for (const p of spec.products) {
      const weekend = [0, 6].includes(dayOfWeek(date)) ? (p.weekend ?? 1) : 1;
      const want = sample(rng, p.demand * weekend, p.step ?? 1);
      takeOut(sale, closing, date, p, Math.min(want, onHand(p)));
    }
    if (!rows.movementLines.some((l) => l.movementId === sale)) rows.movements.pop();

    // Stocktakes after closing.
    const stIndex = spec.stocktakeDaysAgo.indexOf(ago);
    if (stIndex >= 0) {
      const time = at(date, "21:40");
      const stId = newId(time);
      const posted = addMovement(time, { type: "stocktake", createdBy: owner, note: `Opname ${stIndex === 0 ? "bulanan" : "akhir tahun"}` });
      for (const p of spec.products) {
        const system = onHand(p);
        const variance = Math.max(-system, p.stocktakeVariance?.[stIndex] ?? 0);
        rows.stocktakeLines.push({
          id: newId(time),
          tenantId,
          stocktakeId: stId,
          productId: productIds.get(p.key)!,
          systemQty: system,
          countedQty: round3(system + variance),
          countedBy: staff,
          countedAt: time,
          createdAt: time,
        });
        if (variance < 0) takeOut(posted, time, date, p, -variance);
        if (variance > 0) receiveInto(posted, time, date, p, variance);
      }
      rows.stocktakes.push({
        id: stId,
        tenantId,
        warehouseId,
        status: "approved",
        scope: "full",
        startedBy: owner,
        approvedBy: owner,
        postedMovementId: posted,
        startedAt: at(date, "21:10"),
        approvedAt: time,
        createdAt: time,
        updatedAt: time,
      });
      if (!rows.movementLines.some((l) => l.movementId === posted)) {
        rows.movements.pop();
        rows.stocktakes.at(-1)!.postedMovementId = null;
      }
    }

    // Reorder check: what the owner would have ordered that evening.
    const toOrder = new Map<string, { product: ProductSpec; baseQty: number }[]>();
    for (const p of spec.products) {
      if (p.forgetDays !== undefined && ago <= p.forgetDays) continue;
      const sup = supplierOf(p);
      const safety = p.safetyDays ?? 2;
      const avg = avgDemand(p);
      const position = onHand(p) + onOrder(p);
      if (position > avg * (sup.leadTimeDays + safety + 1)) continue;
      const target = avg * (sup.leadTimeDays + safety + coverDays(p, sup.leadTimeDays, rng));
      const qty = packRound(Math.max(target - position, avg), p);
      toOrder.set(sup.key, [...(toOrder.get(sup.key) ?? []), { product: p, baseQty: qty }]);
    }
    for (const [supKey, lines] of toOrder) {
      const sup = spec.suppliers.find((x) => x.key === supKey)!;
      const time = at(date, "21:30");
      const poId = newId(time);
      const arrival = addDays(date, sup.leadTimeDays);
      poSeq++;
      const number = orderNumber(Number(date.slice(0, 4)), poSeq);
      const draftLines = lines.map((l) => ({
        productId: productIds.get(l.product.key)!,
        name: l.product.name,
        sku: l.product.sku,
        qty: l.product.orderUnit ? l.baseQty / l.product.orderUnit.factor : l.baseQty,
        unit: l.product.orderUnit?.unit ?? l.product.baseUnit,
        baseQty: l.baseQty,
      }));
      rows.purchaseOrders.push({
        id: poId,
        tenantId,
        supplierId: supplierIds.get(supKey)!,
        number,
        status: "sent",
        channel: "whatsapp",
        messageText: whatsappMessage(
          { lines: draftLines, expectedOn: arrival },
          { businessName: spec.name, orderNumber: number, contactName: sup.contactName, senderName: "Hendra" },
        ),
        expectedOn: arrival,
        createdBy: owner,
        sentAt: time,
        createdAt: time,
        updatedAt: time,
      });
      for (const l of draftLines) {
        const p = lines.find((x) => productIds.get(x.product.key) === l.productId)!.product;
        rows.purchaseOrderLines.push({
          id: newId(time),
          tenantId,
          purchaseOrderId: poId,
          productId: l.productId,
          qtyOrdered: l.qty,
          unit: l.unit,
          unitFactor: p.orderUnit?.factor ?? 1,
          unitCostEstimate: p.cost,
          createdAt: time,
        });
      }
      pending.push({ poId, supplierKey: supKey, arrival, lines });
    }
  }

  rows.auditLogs.push(
    { id: newId(at("2026-10-02", "10:00")), tenantId, actorId: owner, action: "supplier.lead_time_changed", entity: "suppliers", entityId: supplierIds.get(spec.suppliers[0]!.key)!, diff: { lead_time_days: { from: spec.suppliers[0]!.leadTimeDays - 1, to: spec.suppliers[0]!.leadTimeDays } }, at: at("2026-10-02", "10:00") },
    { id: newId(at("2026-09-01", "09:30")), tenantId, actorId: owner, action: "membership.invited", entity: "memberships", entityId: null, diff: { role: spec.members.at(-1)!.role }, at: at("2026-09-01", "09:30") },
  );
}

function avgDemand(p: ProductSpec): number {
  return (p.demand * (5 + 2 * (p.weekend ?? 1))) / 7;
}

/** Days an order should last after arrival. Perishables are bought for a few days only. */
function coverDays(p: ProductSpec, leadTime: number, rng: Rng): number {
  const normal = rng.int(12, 18);
  if (p.shelfLife === undefined || p.shelfLife > 60) return normal;
  return Math.max(1, Math.min(normal, Math.floor(p.shelfLife / 2) - leadTime));
}

function packRound(qty: number, p: ProductSpec): number {
  const pack = p.orderUnit?.factor ?? 1;
  return Math.max(pack, Math.ceil(qty / pack) * pack);
}

function sample(rng: Rng, mean: number, step: number): number {
  if (step >= 1) return rng.poisson(mean);
  const value = mean * (1 + 0.25 * rng.normal());
  return Math.max(0, Math.round(value / step) * step);
}

function dayIndex(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Fake but well-formed EAN-13 in the 200-299 in-store range. */
function barcodeFor(tenantKey: string, sku: string): string {
  let hash = 0;
  for (const ch of tenantKey + sku) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const body = `2${String(hash).padStart(11, "0").slice(-11)}`;
  const sum = [...body].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return body + ((10 - (sum % 10)) % 10);
}
