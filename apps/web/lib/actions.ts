import { type PurchaseOrderDraft, addDays, orderNumber } from "@inventa/domain";
import { type TenantSession, type Tx, schema } from "@inventa/db";
import { sql } from "drizzle-orm";

// Writes from the "Hari ini" screen. Each runs inside the tenant's RLS
// session; stock only ever changes by appending movements.

export function uuidv7(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const ms = BigInt(Date.now());
  for (let i = 0; i < 6; i++) bytes[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Demo clock: the app always lives on the seed's demo day, at the current wall time. */
export function demoNow(today: string): Date {
  const now = new Date();
  const time = now.toTimeString().slice(0, 8);
  return new Date(`${today}T${time}+07:00`);
}

export async function snoozeTask(tx: Tx, s: TenantSession, taskKey: string, until: string) {
  await tx
    .insert(schema.taskSnoozes)
    .values({ id: uuidv7(), tenantId: s.tenantId, taskKey, snoozedUntil: until, snoozedBy: s.userId })
    .onConflictDoUpdate({
      target: [schema.taskSnoozes.tenantId, schema.taskSnoozes.taskKey],
      set: { snoozedUntil: until, snoozedBy: s.userId },
    });
}

export async function nextOrderNumber(tx: Tx, today: string): Promise<string> {
  const year = Number(today.slice(0, 4));
  const result = await tx.execute<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM purchase_orders WHERE number LIKE ${`PO-${year}-%`}`,
  );
  return orderNumber(year, (result.rows[0]?.n ?? 0) + 1);
}

/** Records the order as sent over WhatsApp. Stock changes only when it is received. */
export async function recordSentOrder(
  tx: Tx,
  s: TenantSession,
  input: { draft: PurchaseOrderDraft; number: string; message: string; today: string; unitCost: Map<string, number> },
) {
  const id = uuidv7();
  const now = demoNow(input.today);
  await tx.insert(schema.purchaseOrders).values({
    id,
    tenantId: s.tenantId,
    supplierId: input.draft.supplierId,
    number: input.number,
    status: "sent",
    channel: "whatsapp",
    messageText: input.message,
    expectedOn: input.draft.expectedOn,
    createdBy: s.userId,
    sentAt: now,
  });
  await tx.insert(schema.purchaseOrderLines).values(
    input.draft.lines.map((l) => ({
      id: uuidv7(),
      tenantId: s.tenantId,
      purchaseOrderId: id,
      productId: l.productId,
      qtyOrdered: l.qty,
      unit: l.unit,
      unitFactor: l.qty === 0 ? 1 : l.baseQty / l.qty,
      unitCostEstimate: input.unitCost.get(l.productId) ?? null,
    })),
  );
  return id;
}

async function defaultWarehouse(tx: Tx): Promise<string> {
  const r = await tx.execute<{ id: string }>(sql`SELECT id FROM warehouses ORDER BY is_default DESC, code LIMIT 1`);
  return r.rows[0]!.id;
}

/** Takes an expired batch off the books with reason "expired". */
export async function writeOffBatch(
  tx: Tx,
  s: TenantSession,
  input: { productId: string; batchId: string; batchNo: string; today: string },
) {
  const stock = await tx.execute<{ warehouse_id: string; qty: string }>(
    sql`SELECT warehouse_id, qty FROM stock_balances WHERE batch_id = ${input.batchId} AND qty > 0`,
  );
  const cost = await tx.execute<{ avg_cost: string | null }>(
    sql`SELECT avg_cost FROM product_costs WHERE product_id = ${input.productId}`,
  );
  const movementId = uuidv7();
  const now = demoNow(input.today);
  await tx.insert(schema.movements).values({
    id: movementId,
    tenantId: s.tenantId,
    type: "issue",
    issueReason: "expired",
    note: `Batch ${input.batchNo} kedaluwarsa, ditarik dari rak`,
    createdBy: s.userId,
    occurredAt: now,
  });
  await tx.insert(schema.movementLines).values(
    stock.rows.map((r) => ({
      id: uuidv7(),
      tenantId: s.tenantId,
      movementId,
      productId: input.productId,
      batchId: input.batchId,
      warehouseId: r.warehouse_id,
      qtyDelta: -Number(r.qty),
      unitCost: Number(cost.rows[0]?.avg_cost ?? 0),
    })),
  );
  return movementId;
}

/**
 * A one-product count. Posts the difference as a stocktake movement (taking
 * from the soonest-expiring batch first) and keeps the count in history.
 */
export async function recordCount(
  tx: Tx,
  s: TenantSession,
  input: { productId: string; counted: number; today: string },
): Promise<number> {
  const balances = (
    await tx.execute<{ batch_id: string | null; warehouse_id: string; qty: string; expires_on: string | null }>(
      sql`SELECT sb.batch_id, sb.warehouse_id, sb.qty, b.expires_on::text AS expires_on
          FROM stock_balances sb LEFT JOIN batches b ON b.id = sb.batch_id
          WHERE sb.product_id = ${input.productId}
          ORDER BY b.expires_on NULLS LAST`,
    )
  ).rows.map((r) => ({ ...r, qty: Number(r.qty) }));
  const system = balances.reduce((sum, b) => sum + b.qty, 0);
  const variance = Math.round((input.counted - system) * 1000) / 1000;
  const cost = await tx.execute<{ avg_cost: string | null }>(
    sql`SELECT avg_cost FROM product_costs WHERE product_id = ${input.productId}`,
  );
  const unitCost = Number(cost.rows[0]?.avg_cost ?? 0);
  const warehouseId = balances[0]?.warehouse_id ?? (await defaultWarehouse(tx));
  const now = demoNow(input.today);

  let movementId: string | null = null;
  if (variance !== 0) {
    movementId = uuidv7();
    await tx.insert(schema.movements).values({
      id: movementId,
      tenantId: s.tenantId,
      type: "stocktake",
      note: "Hitung ulang dari layar Hari ini",
      createdBy: s.userId,
      occurredAt: now,
    });
    const lines: (typeof schema.movementLines.$inferInsert)[] = [];
    if (variance > 0) {
      const target = balances.at(-1);
      lines.push({ id: uuidv7(), tenantId: s.tenantId, movementId, productId: input.productId, batchId: target?.batch_id ?? null, warehouseId: target?.warehouse_id ?? warehouseId, qtyDelta: variance, unitCost });
    } else {
      let remaining = -variance;
      for (const b of balances) {
        if (remaining <= 0) break;
        const take = Math.min(b.qty, remaining);
        if (take <= 0) continue;
        lines.push({ id: uuidv7(), tenantId: s.tenantId, movementId, productId: input.productId, batchId: b.batch_id, warehouseId: b.warehouse_id, qtyDelta: -take, unitCost });
        remaining = Math.round((remaining - take) * 1000) / 1000;
      }
    }
    await tx.insert(schema.movementLines).values(lines);
  }

  const stocktakeId = uuidv7();
  await tx.insert(schema.stocktakes).values({
    id: stocktakeId,
    tenantId: s.tenantId,
    warehouseId,
    status: "approved",
    scope: "cycle",
    startedBy: s.userId,
    approvedBy: s.userId,
    postedMovementId: movementId,
    startedAt: now,
    approvedAt: now,
  });
  await tx.insert(schema.stocktakeLines).values({
    id: uuidv7(),
    tenantId: s.tenantId,
    stocktakeId,
    productId: input.productId,
    systemQty: system,
    countedQty: input.counted,
    countedBy: s.userId,
    countedAt: now,
  });
  // A repeated difference is a real problem to investigate, not something
  // to recount tomorrow; keep it off the list for a week.
  if (variance !== 0) await snoozeTask(tx, s, `recount:${input.productId}`, addDays(input.today, 7));
  return variance;
}

/** Undo for a write-off or count: posts the exact opposite, never deletes. */
export async function reverseMovement(tx: Tx, s: TenantSession, input: { movementId: string; note: string; today: string }) {
  const lines = await tx.execute<{ product_id: string; batch_id: string | null; warehouse_id: string; qty_delta: string; unit_cost: string }>(
    sql`SELECT product_id, batch_id, warehouse_id, qty_delta, unit_cost FROM movement_lines WHERE movement_id = ${input.movementId}`,
  );
  const id = uuidv7();
  await tx.insert(schema.movements).values({
    id,
    tenantId: s.tenantId,
    type: "reversal",
    reversesId: input.movementId,
    note: input.note,
    createdBy: s.userId,
    occurredAt: demoNow(input.today),
  });
  await tx.insert(schema.movementLines).values(
    lines.rows.map((l) => ({
      id: uuidv7(),
      tenantId: s.tenantId,
      movementId: id,
      productId: l.product_id,
      batchId: l.batch_id,
      warehouseId: l.warehouse_id,
      qtyDelta: -Number(l.qty_delta),
      unitCost: Number(l.unit_cost),
    })),
  );
}

export async function cancelOrder(tx: Tx, orderId: string) {
  await tx.execute(sql`UPDATE purchase_orders SET status = 'cancelled', updated_at = now() WHERE id = ${orderId}`);
}

export async function clearSnooze(tx: Tx, taskKey: string) {
  await tx.execute(sql`DELETE FROM task_snoozes WHERE task_key = ${taskKey}`);
}
