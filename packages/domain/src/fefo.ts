import type { IsoDate } from "./dates";

export interface BatchStock {
  batchId: string;
  batchNo: string;
  /** null for products sold without an expiry date. */
  expiresOn: IsoDate | null;
  receivedAt: string;
  qty: number;
}

export interface Allocation {
  batchId: string;
  batchNo: string;
  qty: number;
}

export interface FefoResult {
  allocations: Allocation[];
  /** Quantity that could not be covered by sellable stock. */
  shortfall: number;
  /** Batches skipped because they are already expired on `today`. */
  skippedExpired: Allocation[];
}

/**
 * First-expired, first-out. Batches expiring soonest leave first; batches
 * without an expiry date go last; ties fall back to the oldest receipt.
 * Expired batches are never allocated to a sale.
 */
export function allocateFefo(batches: readonly BatchStock[], qty: number, today: IsoDate): FefoResult {
  if (!(qty > 0)) throw new RangeError("Jumlah yang dikeluarkan harus lebih dari nol");

  const sellable = batches.filter((b) => b.qty > 0 && (b.expiresOn === null || b.expiresOn >= today));
  const skippedExpired = batches
    .filter((b) => b.qty > 0 && b.expiresOn !== null && b.expiresOn < today)
    .map((b) => ({ batchId: b.batchId, batchNo: b.batchNo, qty: b.qty }));

  const ordered = [...sellable].sort((a, b) => {
    if (a.expiresOn !== b.expiresOn) {
      if (a.expiresOn === null) return 1;
      if (b.expiresOn === null) return -1;
      return a.expiresOn < b.expiresOn ? -1 : 1;
    }
    return a.receivedAt.localeCompare(b.receivedAt) || a.batchId.localeCompare(b.batchId);
  });

  const allocations: Allocation[] = [];
  let remaining = qty;
  for (const b of ordered) {
    if (remaining <= 0) break;
    const take = Math.min(b.qty, remaining);
    allocations.push({ batchId: b.batchId, batchNo: b.batchNo, qty: take });
    remaining = Math.round((remaining - take) * 1e6) / 1e6;
  }

  return { allocations, shortfall: Math.max(0, remaining), skippedExpired };
}
