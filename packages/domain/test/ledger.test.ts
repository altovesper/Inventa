import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  LedgerError,
  type Movement,
  assertNoNegativeStock,
  balances,
  movementSchema,
  onHand,
  reverse,
  trace,
} from "../src";

let seq = 0;
function mv(partial: Partial<Movement> & Pick<Movement, "type" | "lines">): Movement {
  seq++;
  return movementSchema.parse({
    id: `m${seq}`,
    tenantId: "t1",
    occurredAt: `2026-12-${String(seq).padStart(2, "0")}T08:00:00Z`,
    createdBy: "u1",
    issueReason: partial.type === "issue" ? "sale" : null,
    ...partial,
  });
}
const line = (qtyDelta: number, over: Partial<Movement["lines"][number]> = {}) => ({
  productId: "p1",
  warehouseId: "w1",
  batchId: null,
  qtyDelta,
  unitCost: 2500,
  ...over,
});

describe("movement rules", () => {
  it("rejects a receipt with a negative line", () => {
    expect(() => mv({ type: "receipt", lines: [line(-1)] })).toThrow(/positif/);
  });

  it("requires a reason on stock out", () => {
    expect(() => mv({ type: "issue", issueReason: null, lines: [line(-1)] })).toThrow(/alasan/);
  });

  it("rejects an unbalanced transfer", () => {
    expect(() =>
      mv({ type: "transfer", lines: [line(-5), line(4, { warehouseId: "w2" })] }),
    ).toThrow(/seimbang/);
  });

  it("accepts a balanced transfer and moves stock between warehouses", () => {
    const ms = [
      mv({ type: "receipt", lines: [line(10)] }),
      mv({ type: "transfer", lines: [line(-4), line(4, { warehouseId: "w2" })] }),
    ];
    expect(onHand(ms, "p1")).toBe(10);
    expect(onHand(ms, "p1", "w1")).toBe(6);
    expect(onHand(ms, "p1", "w2")).toBe(4);
  });

  it("rejects a zero quantity", () => {
    expect(() => mv({ type: "adjustment", lines: [line(0)] })).toThrow();
  });
});

describe("balances", () => {
  it("is derived from lines and drops zero rows", () => {
    const ms = [
      mv({ type: "receipt", lines: [line(24), line(12, { productId: "p2" })] }),
      mv({ type: "issue", lines: [line(-24)] }),
    ];
    expect(balances(ms)).toEqual([{ productId: "p2", warehouseId: "w1", batchId: null, qty: 12 }]);
  });

  it("does not drift with fractional units", () => {
    const ms = [mv({ type: "receipt", lines: [line(0.1)] }), mv({ type: "receipt", lines: [line(0.2)] })];
    expect(onHand(ms, "p1")).toBe(0.3);
  });

  it("equals the plain sum of deltas for any sequence of adjustments", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: -50, max: 50 }).filter((n) => n !== 0), { maxLength: 40 }), (deltas) => {
        const ms = deltas.map((d) => mv({ type: "adjustment", lines: [line(d)] }));
        expect(onHand(ms, "p1")).toBe(deltas.reduce((s, d) => s + d, 0));
      }),
    );
  });
});

describe("reverse", () => {
  it("cancels the original exactly, whatever it contained", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            productId: fc.constantFrom("p1", "p2", "p3"),
            warehouseId: fc.constantFrom("w1", "w2"),
            qty: fc.integer({ min: 1, max: 500 }),
          }),
          { minLength: 1, maxLength: 6 },
        ),
        (rows) => {
          const original = mv({
            type: "receipt",
            lines: rows.map((r) => line(r.qty, { productId: r.productId, warehouseId: r.warehouseId })),
          });
          const fix = reverse(original, [original], { id: "r", occurredAt: "2026-12-31T00:00:00Z", createdBy: "u2", note: "salah input" });
          expect(balances([original, fix])).toEqual([]);
          expect(fix.reversesId).toBe(original.id);
        },
      ),
    );
  });

  it("refuses to reverse twice or to reverse a reversal", () => {
    const original = mv({ type: "receipt", lines: [line(5)] });
    const input = { id: "r1", occurredAt: "2026-12-31T00:00:00Z", createdBy: "u2", note: "salah input" };
    const fix = reverse(original, [original], input);
    expect(() => reverse(original, [original, fix], { ...input, id: "r2" })).toThrow(LedgerError);
    expect(() => reverse(fix, [original, fix], { ...input, id: "r3" })).toThrow(/tidak bisa dibalik/);
  });

  it("requires a reason", () => {
    const original = mv({ type: "receipt", lines: [line(5)] });
    expect(() => reverse(original, [original], { id: "r", occurredAt: "x", createdBy: "u", note: " " })).toThrow(/alasan/);
  });
});

describe("negative stock guard", () => {
  it("blocks taking out more than is on hand in that warehouse", () => {
    const ms = [mv({ type: "receipt", lines: [line(3)] })];
    expect(() => assertNoNegativeStock(ms, mv({ type: "issue", lines: [line(-4)] }))).toThrow(/tidak cukup/);
    expect(() => assertNoNegativeStock(ms, mv({ type: "issue", lines: [line(-3)] }))).not.toThrow();
  });
});

describe("trace", () => {
  it("lists every movement for the product with a running balance", () => {
    const ms = [
      mv({ type: "receipt", lines: [line(10)] }),
      mv({ type: "receipt", lines: [line(7, { productId: "p2" })] }),
      mv({ type: "issue", lines: [line(-3)] }),
    ];
    expect(trace(ms, "p1").map((r) => [r.delta, r.balanceAfter])).toEqual([
      [10, 10],
      [-3, 7],
    ]);
  });
});
