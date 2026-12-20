import { type IsoDate, addDays } from "@inventa/domain";
import { DEMO_TODAY, type SeedRows } from "@inventa/db/memory";

// Everything done on the phone is an event appended on top of the fixed seed.
// Stock changes are ledger movements, never edits; undo appends a reversal.

export type IssueReason = "sale" | "usage" | "damaged" | "expired";

export interface EventLine {
  productId: string;
  batchId: string | null;
  qtyDelta: number;
  unitCost: number;
}

export interface MovementEvent {
  kind: "movement";
  id: string;
  tenantId: string;
  userId: string;
  at: string;
  type: "receipt" | "issue" | "reversal";
  issueReason?: IssueReason;
  reference: string;
  lines: EventLine[];
  newBatches: { id: string; productId: string; batchNo: string; expiresOn: IsoDate }[];
  purchaseOrderId?: string;
  receivedLines?: { lineId: string; qty: number }[];
  reversesId?: string;
}

export interface OrderEvent {
  kind: "order";
  id: string;
  tenantId: string;
  userId: string;
  at: string;
  supplierId: string;
  number: string;
  expectedOn: IsoDate;
  message: string;
  lines: { productId: string; qty: number; unit: string; factor: number; unitCost: number }[];
}

export interface CancelOrderEvent {
  kind: "cancel_order";
  id: string;
  tenantId: string;
  at: string;
  purchaseOrderId: string;
}

export interface SnoozeEvent {
  kind: "snooze";
  id: string;
  tenantId: string;
  taskKey: string;
  until: IsoDate;
}

export interface CountEvent {
  kind: "count";
  id: string;
  tenantId: string;
  userId: string;
  at: string;
  lines: { productId: string; systemQty: number; countedQty: number }[];
}

export type LocalEvent = MovementEvent | OrderEvent | CancelOrderEvent | SnoozeEvent | CountEvent;

let seq = 0;
export const localId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Wall-clock time of day, placed on the fixed demo date (WIB). */
export function demoNow(): string {
  const wib = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(11, 19);
  return new Date(`${DEMO_TODAY}T${wib}+07:00`).toISOString();
}

export function snoozesFor(events: readonly LocalEvent[], tenantId: string): Map<string, IsoDate> {
  const out = new Map<string, IsoDate>();
  for (const e of events) if (e.kind === "snooze" && e.tenantId === tenantId) out.set(e.taskKey, e.until);
  return out;
}

export const tomorrow = () => addDays(DEMO_TODAY, 1);

type Row<K extends keyof SeedRows> = SeedRows[K][number];

/** Seed rows plus everything recorded on this phone. */
export function applyEvents(base: SeedRows, events: readonly LocalEvent[]): SeedRows {
  if (events.length === 0) return base;
  const movements = [...base.movements];
  const movementLines = [...base.movementLines];
  const batches = [...base.batches];
  const purchaseOrders = base.purchaseOrders.map((o) => ({ ...o }));
  const purchaseOrderLines = base.purchaseOrderLines.map((l) => ({ ...l }));
  const warehouseOf = new Map<string, string>();
  for (const w of base.warehouses) if (w.isDefault) warehouseOf.set(w.tenantId, w.id!);

  for (const e of events) {
    if (e.kind === "movement") {
      const at = new Date(e.at);
      for (const b of e.newBatches) {
        batches.push({ id: b.id, tenantId: e.tenantId, productId: b.productId, batchNo: b.batchNo, expiresOn: b.expiresOn, receivedAt: at, createdAt: at } as Row<"batches">);
      }
      movements.push({
        id: e.id,
        tenantId: e.tenantId,
        type: e.type,
        issueReason: e.issueReason ?? null,
        reference: e.reference,
        purchaseOrderId: e.purchaseOrderId ?? null,
        reversesId: e.reversesId ?? null,
        createdBy: e.userId,
        occurredAt: at,
        createdAt: at,
      } as Row<"movements">);
      e.lines.forEach((l, i) => {
        movementLines.push({
          id: `${e.id}-${i}`,
          tenantId: e.tenantId,
          movementId: e.id,
          productId: l.productId,
          batchId: l.batchId,
          warehouseId: warehouseOf.get(e.tenantId)!,
          qtyDelta: l.qtyDelta,
          unitCost: l.unitCost,
          createdAt: at,
        } as Row<"movementLines">);
      });
      if (e.purchaseOrderId && e.receivedLines) {
        for (const r of e.receivedLines) {
          const line = purchaseOrderLines.find((l) => l.id === r.lineId);
          if (line) line.qtyReceived = Number(line.qtyReceived ?? 0) + r.qty;
        }
        const po = purchaseOrders.find((o) => o.id === e.purchaseOrderId);
        if (po) {
          const lines = purchaseOrderLines.filter((l) => l.purchaseOrderId === po.id);
          po.status = lines.every((l) => Number(l.qtyReceived ?? 0) >= Number(l.qtyOrdered)) ? "received" : "partially_received";
        }
      }
    } else if (e.kind === "order") {
      const at = new Date(e.at);
      purchaseOrders.push({
        id: e.id,
        tenantId: e.tenantId,
        supplierId: e.supplierId,
        number: e.number,
        status: "sent",
        channel: "whatsapp",
        messageText: e.message,
        expectedOn: e.expectedOn,
        createdBy: e.userId,
        sentAt: at,
        createdAt: at,
        updatedAt: at,
      } as Row<"purchaseOrders">);
      e.lines.forEach((l, i) => {
        purchaseOrderLines.push({
          id: `${e.id}-${i}`,
          tenantId: e.tenantId,
          purchaseOrderId: e.id,
          productId: l.productId,
          qtyOrdered: l.qty,
          qtyReceived: 0,
          unit: l.unit,
          unitFactor: l.factor,
          unitCostEstimate: l.unitCost,
          createdAt: at,
        } as Row<"purchaseOrderLines">);
      });
    } else if (e.kind === "cancel_order") {
      const po = purchaseOrders.find((o) => o.id === e.purchaseOrderId);
      if (po) po.status = "cancelled";
    }
  }
  return { ...base, movements, movementLines, batches, purchaseOrders, purchaseOrderLines };
}
