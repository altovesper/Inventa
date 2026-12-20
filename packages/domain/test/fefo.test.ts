import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type BatchStock, allocateFefo } from "../src";

const batch = (batchId: string, expiresOn: string | null, qty: number, receivedAt = "2026-11-01"): BatchStock => ({
  batchId,
  batchNo: batchId.toUpperCase(),
  expiresOn,
  receivedAt,
  qty,
});

describe("allocateFefo", () => {
  const today = "2026-12-20";

  it("takes the batch that expires first, then the next", () => {
    const r = allocateFefo([batch("b2", "2027-01-10", 10), batch("b1", "2026-12-24", 4)], 6, today);
    expect(r.allocations).toEqual([
      { batchId: "b1", batchNo: "B1", qty: 4 },
      { batchId: "b2", batchNo: "B2", qty: 2 },
    ]);
    expect(r.shortfall).toBe(0);
  });

  it("never sells an expired batch and reports it", () => {
    const r = allocateFefo([batch("old", "2026-12-19", 5), batch("ok", "2026-12-30", 5)], 3, today);
    expect(r.allocations.map((a) => a.batchId)).toEqual(["ok"]);
    expect(r.skippedExpired).toEqual([{ batchId: "old", batchNo: "OLD", qty: 5 }]);
  });

  it("still sells a batch on its expiry day", () => {
    expect(allocateFefo([batch("b", today, 2)], 1, today).allocations[0]?.batchId).toBe("b");
  });

  it("puts batches without an expiry date last, oldest receipt first", () => {
    const r = allocateFefo(
      [batch("n2", null, 5, "2026-12-01"), batch("n1", null, 5, "2026-11-01"), batch("e", "2027-06-01", 1)],
      7,
      today,
    );
    expect(r.allocations.map((a) => a.batchId)).toEqual(["e", "n1", "n2"]);
  });

  it("reports what it could not cover", () => {
    expect(allocateFefo([batch("b", "2027-01-01", 2)], 5, today).shortfall).toBe(3);
  });

  it("never allocates more than asked or more than a batch holds, and always in expiry order", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            offset: fc.option(fc.integer({ min: -5, max: 60 }), { nil: null }),
            qty: fc.integer({ min: 0, max: 30 }),
          }),
          { maxLength: 8 },
        ),
        fc.integer({ min: 1, max: 120 }),
        (rows, want) => {
          const batches = rows.map((r, i) =>
            batch(`b${i}`, r.offset === null ? null : addDays(today, r.offset), r.qty),
          );
          const res = allocateFefo(batches, want, today);
          const taken = res.allocations.reduce((s, a) => s + a.qty, 0);
          expect(taken + res.shortfall).toBe(want);
          for (const a of res.allocations) {
            const b = batches.find((x) => x.batchId === a.batchId)!;
            expect(a.qty).toBeLessThanOrEqual(b.qty);
            expect(b.expiresOn === null || b.expiresOn >= today).toBe(true);
          }
          const expiries = res.allocations.map((a) => batches.find((x) => x.batchId === a.batchId)!.expiresOn ?? "9999");
          expect([...expiries].sort()).toEqual(expiries);
        },
      ),
    );
  });

  it("rejects a non-positive quantity", () => {
    expect(() => allocateFefo([], 0, today)).toThrow(RangeError);
  });
});

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
