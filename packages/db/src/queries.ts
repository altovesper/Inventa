import {
  type DailyTask,
  type Forecast,
  type IsoDate,
  type Supplier,
  type TaskProduct,
  addDays,
  dailyTasks,
  forecast,
  summarize,
} from "@inventa/domain";
import { sql } from "drizzle-orm";
import type { Tx } from "./client";

// Read models for the app. Every function runs inside withTenant(), so the
// SQL never filters by tenant itself: Postgres RLS already does.

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)).rows as T[];
}

export interface ProductRow extends TaskProduct {
  categoryName: string;
  supplierName: string | null;
  barcode: string | null;
  onHand: number;
  onOrder: number;
  stockValue: number;
  trackExpiry: boolean;
  forecast: Forecast;
}

export async function loadProducts(tx: Tx, today: IsoDate): Promise<ProductRow[]> {
  const products = await rows<{
    id: string;
    name: string;
    sku: string;
    barcode: string | null;
    base_unit: string;
    sell_price: string;
    safety_days: number;
    track_expiry: boolean;
    product_lead: number | null;
    supplier_id: string | null;
    supplier_name: string | null;
    supplier_lead: number | null;
    category_name: string;
    order_unit: string | null;
    order_factor: string | null;
    avg_cost: string | null;
    on_hand: string | null;
  }>(
    tx,
    sql`
      SELECT p.id, p.name, p.sku, p.barcode, p.base_unit, p.sell_price, p.safety_days, p.track_expiry,
             p.lead_time_days AS product_lead, p.supplier_id, s.name AS supplier_name, s.lead_time_days AS supplier_lead,
             c.name AS category_name, u.unit AS order_unit, u.factor AS order_factor, pc.avg_cost,
             (SELECT sum(b.qty) FROM stock_balances b WHERE b.product_id = p.id) AS on_hand
      FROM products p
      JOIN categories c ON c.id = p.category_id
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN product_units u ON u.product_id = p.id AND u.is_purchase_unit
      LEFT JOIN product_costs pc ON pc.product_id = p.id
      WHERE p.archived_at IS NULL
      ORDER BY p.name`,
  );

  const demand = await rows<{ product_id: string; day: string; qty_out: string }>(
    tx,
    sql`SELECT product_id, day::text AS day, qty_out FROM daily_demand
        WHERE day >= ${addDays(today, -28)}::date AND day < ${today}::date`,
  );
  const firstSale = await rows<{ product_id: string; first_day: string }>(
    tx,
    sql`SELECT product_id, min(day)::text AS first_day FROM daily_demand GROUP BY product_id`,
  );
  // Typical shelf life, learned from past batches, caps how much of a
  // perishable product is worth ordering at once.
  const shelfLife = await rows<{ product_id: string; days: string }>(
    tx,
    sql`SELECT product_id, avg(expires_on - received_at::date) AS days FROM batches
        WHERE expires_on IS NOT NULL GROUP BY product_id`,
  );
  const onOrder = await rows<{ product_id: string; qty: string }>(
    tx,
    sql`SELECT l.product_id, sum((l.qty_ordered - l.qty_received) * l.unit_factor) AS qty
        FROM purchase_order_lines l JOIN purchase_orders o ON o.id = l.purchase_order_id
        WHERE o.status IN ('sent', 'partially_received')
        GROUP BY l.product_id`,
  );

  const demandByProduct = new Map<string, Map<IsoDate, number>>();
  for (const d of demand) {
    const m = demandByProduct.get(d.product_id) ?? new Map<IsoDate, number>();
    m.set(d.day, num(d.qty_out));
    demandByProduct.set(d.product_id, m);
  }
  const firstSaleBy = new Map(firstSale.map((r) => [r.product_id, r.first_day]));
  const onOrderBy = new Map(onOrder.map((r) => [r.product_id, num(r.qty)]));
  const shelfLifeBy = new Map(shelfLife.map((r) => [r.product_id, num(r.days)]));

  return products.map((p) => {
    const leadTimeDays = p.product_lead ?? p.supplier_lead ?? 2;
    const factor = p.order_factor === null ? null : num(p.order_factor);
    const onHand = num(p.on_hand);
    const unitCost = num(p.avg_cost);
    const ordered = onOrderBy.get(p.id) ?? 0;
    const shelf = shelfLifeBy.get(p.id);
    const coverDays = shelf === undefined || shelf > 60 ? 14 : Math.max(1, Math.min(14, Math.floor(shelf / 2) - leadTimeDays));
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      baseUnit: p.base_unit,
      sellPrice: num(p.sell_price),
      unitCost,
      supplierId: p.supplier_id,
      supplierName: p.supplier_name,
      categoryName: p.category_name,
      leadTimeDays,
      safetyDays: p.safety_days,
      trackExpiry: p.track_expiry,
      orderUnit: p.order_unit && factor ? { unit: p.order_unit, factor } : null,
      onHand,
      onOrder: ordered,
      stockValue: Math.round(Math.max(0, onHand) * unitCost),
      forecast: forecast({
        today,
        onHand,
        dailyDemand: demandByProduct.get(p.id) ?? new Map(),
        firstSaleOn: firstSaleBy.get(p.id) ?? null,
        leadTimeDays,
        safetyDays: p.safety_days,
        onOrder: ordered,
        coverDays,
        packSize: factor ?? 1,
      }),
    };
  });
}

export async function loadSuppliers(tx: Tx): Promise<Supplier[]> {
  const result = await rows<{ id: string; name: string; contact_name: string | null; whatsapp_phone: string | null; lead_time_days: number }>(
    tx,
    sql`SELECT id, name, contact_name, whatsapp_phone, lead_time_days FROM suppliers WHERE archived_at IS NULL ORDER BY name`,
  );
  return result.map((r) => ({
    id: r.id,
    name: r.name,
    contactName: r.contact_name,
    whatsappPhone: r.whatsapp_phone,
    leadTimeDays: r.lead_time_days,
  }));
}

export interface TodayView {
  today: IsoDate;
  tenant: { id: string; name: string; accentColor: string; businessType: string };
  products: ProductRow[];
  suppliers: Supplier[];
  tasks: DailyTask[];
  summary: ReturnType<typeof summarize>;
  stockValue: number;
}

/** Everything the "Hari ini" screen needs, computed fresh from the ledger. */
export async function loadToday(tx: Tx, today: IsoDate): Promise<TodayView> {
  const [tenant] = await rows<{ id: string; name: string; accent_color: string; business_type: string }>(
    tx,
    sql`SELECT id, name, accent_color, business_type FROM tenants`,
  );
  if (!tenant) throw new Error("Tidak ada usaha dalam sesi ini");

  const products = await loadProducts(tx, today);
  const suppliers = await loadSuppliers(tx);

  const batches = await rows<{ batch_id: string; batch_no: string; product_id: string; expires_on: string; qty: string }>(
    tx,
    sql`SELECT b.id AS batch_id, b.batch_no, b.product_id, b.expires_on::text AS expires_on, sum(sb.qty) AS qty
        FROM stock_balances sb JOIN batches b ON b.id = sb.batch_id
        WHERE b.expires_on IS NOT NULL
        GROUP BY b.id, b.batch_no, b.product_id, b.expires_on
        HAVING sum(sb.qty) > 0`,
  );
  const variances = await rows<{ product_id: string; variance: string }>(
    tx,
    sql`SELECT l.product_id, (l.counted_qty - l.system_qty) AS variance
        FROM stocktake_lines l JOIN stocktakes s ON s.id = l.stocktake_id
        WHERE s.status = 'approved' AND l.counted_qty IS NOT NULL
        ORDER BY s.approved_at`,
  );
  const snoozes = await rows<{ task_key: string; snoozed_until: string }>(
    tx,
    sql`SELECT task_key, snoozed_until::text AS snoozed_until FROM task_snoozes`,
  );

  const varianceBy = new Map<string, number[]>();
  for (const v of variances) varianceBy.set(v.product_id, [...(varianceBy.get(v.product_id) ?? []), num(v.variance)]);

  const tasks = dailyTasks({
    today,
    products,
    forecasts: new Map(products.map((p) => [p.id, p.forecast])),
    onHand: new Map(products.map((p) => [p.id, p.onHand])),
    batches: batches.map((b) => ({ batchId: b.batch_id, batchNo: b.batch_no, productId: b.product_id, expiresOn: b.expires_on, qty: num(b.qty) })),
    stocktakeVariances: varianceBy,
    onOpenOrder: new Set(products.filter((p) => p.onOrder > 0).map((p) => p.id)),
    snoozes: new Map(snoozes.map((s) => [s.task_key, s.snoozed_until])),
    supplierNames: new Map(suppliers.map((s) => [s.id, s.name])),
  });

  return {
    today,
    tenant: { id: tenant.id, name: tenant.name, accentColor: tenant.accent_color, businessType: tenant.business_type },
    products,
    suppliers,
    tasks,
    summary: summarize(tasks),
    stockValue: products.reduce((sum, p) => sum + p.stockValue, 0),
  };
}
