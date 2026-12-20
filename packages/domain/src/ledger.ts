import { z } from "zod";

// Stock is never stored as an editable number. Every change is a movement
// with signed lines; balances are always derived by summing lines.

export const movementTypes = ["receipt", "issue", "adjustment", "transfer", "stocktake", "reversal"] as const;
export type MovementType = (typeof movementTypes)[number];

export const issueReasons = ["sale", "usage", "damaged", "expired"] as const;
export type IssueReason = (typeof issueReasons)[number];

export const movementLineSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  batchId: z.string().min(1).nullable(),
  qtyDelta: z.number().finite().refine((n) => n !== 0, "Jumlah tidak boleh nol"),
  unitCost: z.number().finite().nonnegative(),
});
export type MovementLine = z.infer<typeof movementLineSchema>;

export const movementSchema = z
  .object({
    id: z.string().min(1),
    tenantId: z.string().min(1),
    type: z.enum(movementTypes),
    issueReason: z.enum(issueReasons).nullable().default(null),
    reversesId: z.string().min(1).nullable().default(null),
    occurredAt: z.string().min(1),
    createdBy: z.string().min(1),
    note: z.string().nullable().default(null),
    lines: z.array(movementLineSchema).min(1),
  })
  .superRefine((m, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message });
    const signs = new Set(m.lines.map((l) => Math.sign(l.qtyDelta)));

    if (m.type === "receipt" && signs.has(-1)) issue("Stok masuk hanya boleh berisi jumlah positif");
    if (m.type === "issue" && signs.has(1)) issue("Stok keluar hanya boleh berisi jumlah negatif");
    if (m.type === "issue" && m.issueReason === null) issue("Stok keluar butuh alasan");
    if (m.type !== "issue" && m.issueReason !== null) issue("Alasan hanya untuk stok keluar");
    if (m.type === "reversal" && m.reversesId === null) issue("Koreksi harus menunjuk mutasi yang dibalik");
    if (m.type !== "reversal" && m.reversesId !== null) issue("Hanya koreksi yang boleh menunjuk mutasi lain");

    if (m.type === "transfer") {
      const net = new Map<string, number>();
      for (const l of m.lines) {
        const key = `${l.productId}|${l.batchId ?? ""}`;
        net.set(key, (net.get(key) ?? 0) + l.qtyDelta);
      }
      if ([...net.values()].some((n) => Math.abs(n) > 1e-9)) {
        issue("Pindah gudang harus seimbang: yang keluar sama dengan yang masuk");
      }
    }
  });
export type Movement = z.infer<typeof movementSchema>;

export interface BalanceKey {
  productId: string;
  warehouseId: string;
  batchId: string | null;
}

export interface Balance extends BalanceKey {
  qty: number;
}

const keyOf = (k: BalanceKey) => `${k.productId}|${k.warehouseId}|${k.batchId ?? ""}`;

/** Sum of all lines per (product, warehouse, batch). Zero balances are dropped. */
export function balances(movements: readonly Movement[]): Balance[] {
  const totals = new Map<string, Balance>();
  for (const m of movements) {
    for (const l of m.lines) {
      const key = keyOf(l);
      const current = totals.get(key);
      if (current) current.qty += l.qtyDelta;
      else totals.set(key, { productId: l.productId, warehouseId: l.warehouseId, batchId: l.batchId, qty: l.qtyDelta });
    }
  }
  return [...totals.values()]
    .map((b) => ({ ...b, qty: round(b.qty) }))
    .filter((b) => b.qty !== 0);
}

/** On-hand quantity of one product, optionally limited to one warehouse. */
export function onHand(movements: readonly Movement[], productId: string, warehouseId?: string): number {
  let qty = 0;
  for (const m of movements) {
    for (const l of m.lines) {
      if (l.productId === productId && (warehouseId === undefined || l.warehouseId === warehouseId)) {
        qty += l.qtyDelta;
      }
    }
  }
  return round(qty);
}

/**
 * Every movement that touched a product, oldest first, with the running
 * balance after it. This is what the "why is this number X?" panel shows.
 */
export function trace(movements: readonly Movement[], productId: string, warehouseId?: string) {
  const rows: { movement: Movement; delta: number; balanceAfter: number }[] = [];
  let running = 0;
  const sorted = [...movements].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  for (const m of sorted) {
    const touched = m.lines.filter(
      (l) => l.productId === productId && (warehouseId === undefined || l.warehouseId === warehouseId),
    );
    if (touched.length === 0) continue;
    const delta = round(touched.reduce((sum, l) => sum + l.qtyDelta, 0));
    running = round(running + delta);
    rows.push({ movement: m, delta, balanceAfter: running });
  }
  return rows;
}

export class LedgerError extends Error {
  override name = "LedgerError";
}

/**
 * Builds the movement that cancels `original`. Movements are never edited
 * or deleted; a mistake is fixed by posting its exact opposite.
 */
export function reverse(
  original: Movement,
  all: readonly Movement[],
  input: { id: string; occurredAt: string; createdBy: string; note: string },
): Movement {
  if (original.type === "reversal") throw new LedgerError("Koreksi tidak bisa dibalik lagi; catat mutasi baru");
  if (all.some((m) => m.reversesId === original.id)) throw new LedgerError("Mutasi ini sudah pernah dibalik");
  if (input.note.trim().length < 3) throw new LedgerError("Tulis alasan koreksi");

  return movementSchema.parse({
    id: input.id,
    tenantId: original.tenantId,
    type: "reversal",
    issueReason: null,
    reversesId: original.id,
    occurredAt: input.occurredAt,
    createdBy: input.createdBy,
    note: input.note.trim(),
    lines: original.lines.map((l) => ({ ...l, qtyDelta: -l.qtyDelta })),
  });
}

/**
 * Rejects movements that would push any (product, warehouse, batch) below
 * zero. Runs before a movement is written.
 */
export function assertNoNegativeStock(existing: readonly Movement[], next: Movement): void {
  const after = new Map(balances(existing).map((b) => [keyOf(b), b.qty]));
  for (const l of next.lines) {
    const key = keyOf(l);
    after.set(key, round((after.get(key) ?? 0) + l.qtyDelta));
  }
  for (const l of next.lines) {
    if (l.qtyDelta < 0 && (after.get(keyOf(l)) ?? 0) < 0) {
      throw new LedgerError("Stok tidak cukup untuk dikeluarkan");
    }
  }
}

/** Avoids 0.30000000000000004 when summing fractional units (kg, liter). */
function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}
