import { describe, expect, it } from "vitest";
import {
  type DailyTask,
  type Forecast,
  type TaskInput,
  type TaskProduct,
  dailyTasks,
  draftsFromTasks,
  orderNumber,
  summarize,
  whatsappLink,
  whatsappMessage,
  type ReorderTask,
  taskDueLabel,
} from "../src";

const today = "2026-12-20";

const product = (over: Partial<TaskProduct> & Pick<TaskProduct, "id" | "name">): TaskProduct => ({
  sku: over.id.toUpperCase(),
  baseUnit: "pcs",
  sellPrice: 3500,
  unitCost: 3000,
  supplierId: "s1",
  leadTimeDays: 3,
  safetyDays: 1,
  orderUnit: { unit: "dus", factor: 40 },
  ...over,
});

const fc = (over: Partial<Forecast>): Forecast => ({
  method: "weighted_ma_weekly_seasonal",
  windowDays: 28,
  historyDays: 28,
  avgDailyDemand: 10,
  weekdayFactors: [1, 1, 1, 1, 1, 1, 1],
  daysLeft: 3,
  stockoutOn: "2026-12-23",
  reorderBy: "2026-12-19",
  suggestedQty: 160,
  coverDays: 14,
  confidence: "high",
  ...over,
});

function input(over: Partial<TaskInput> = {}): TaskInput {
  return {
    today,
    products: [product({ id: "mie", name: "Mi Goreng Spesial 85 g" })],
    forecasts: new Map([["mie", fc({})]]),
    onHand: new Map([["mie", 30]]),
    batches: [],
    stocktakeVariances: new Map(),
    onOpenOrder: new Set(),
    snoozes: new Map(),
    supplierNames: new Map([["s1", "CV Sumber Pangan"]]),
    ...over,
  };
}

describe("reorder tasks", () => {
  it("appears once the reorder date has come, with qty in cartons and Rupiah at stake", () => {
    const [t] = dailyTasks(input()) as ReorderTask[];
    expect(t?.title).toBe("Pesan 4 dus Mi Goreng Spesial 85 g");
    expect(t?.detail).toContain("ke CV Sumber Pangan");
    // 10 per day * 3 days lead time * Rp3.500
    expect(t?.impact).toBe(105_000);
    expect(t?.impactLabel).toBe("Rp105.000 penjualan hilang bila terlambat");
    // ordered today arrives 23 Dec, stock runs out 23 Dec
    expect(t?.emptyDaysIfOrderedToday).toBe(0);
    expect(t?.why.length).toBeGreaterThan(3);
  });

  it("does not appear before the reorder date", () => {
    expect(dailyTasks(input({ forecasts: new Map([["mie", fc({ reorderBy: "2026-12-21" })]]) }))).toEqual([]);
  });

  it("does not appear when the product is already on a sent order", () => {
    expect(dailyTasks(input({ onOpenOrder: new Set(["mie"]) }))).toEqual([]);
  });

  it("stays hidden while snoozed and comes back the day after", () => {
    expect(dailyTasks(input({ snoozes: new Map([["reorder:mie", today]]) }))).toEqual([]);
    expect(dailyTasks(input({ snoozes: new Map([["reorder:mie", "2026-12-19"]]) }))).toHaveLength(1);
  });
});

describe("expiry tasks", () => {
  const milk = product({ id: "susu", name: "Susu UHT 1 L", unitCost: 18_000, baseUnit: "kotak" });
  const base = input({
    products: [milk],
    forecasts: new Map([["susu", fc({ avgDailyDemand: 2, reorderBy: null, stockoutOn: null })]]),
  });

  it("flags only the part that will not sell before it expires", () => {
    const tasks = dailyTasks({
      ...base,
      batches: [{ batchId: "b1", batchNo: "B-221", productId: "susu", expiresOn: "2026-12-23", qty: 10 }],
    });
    // 3 days * 2 per day = 6 sell, 4 at risk * Rp18.000
    expect(tasks[0]).toMatchObject({ kind: "expiry", qtyAtRisk: 4, impact: 72_000 });
    expect(tasks[0]?.title).toBe("Keluarkan Susu UHT 1 L batch B-221 lebih dulu");
  });

  it("skips a batch that will sell out in time", () => {
    const tasks = dailyTasks({
      ...base,
      batches: [{ batchId: "b1", batchNo: "B-1", productId: "susu", expiresOn: "2026-12-26", qty: 5 }],
    });
    expect(tasks).toEqual([]);
  });

  it("lets older batches sell first before counting a later batch as safe", () => {
    const tasks = dailyTasks({
      ...base,
      batches: [
        { batchId: "a", batchNo: "A", productId: "susu", expiresOn: "2026-12-22", qty: 4 },
        { batchId: "b", batchNo: "B", productId: "susu", expiresOn: "2026-12-25", qty: 6 },
      ],
    });
    // A: 2 days * 2 = 4 sells, nothing at risk. B: 5 days * 2 = 10 minus 4 used by A = 6 sells, nothing at risk.
    expect(tasks).toEqual([]);
    const tight = dailyTasks({
      ...base,
      batches: [
        { batchId: "a", batchNo: "A", productId: "susu", expiresOn: "2026-12-22", qty: 4 },
        { batchId: "b", batchNo: "B", productId: "susu", expiresOn: "2026-12-24", qty: 6 },
      ],
    });
    // B: 4 days * 2 = 8 minus 4 = 4 sells, 2 at risk
    expect(tight).toHaveLength(1);
    expect(tight[0]).toMatchObject({ batchNo: "B", qtyAtRisk: 2 });
  });

  it("asks to pull an expired batch off the shelf", () => {
    const tasks = dailyTasks({
      ...base,
      batches: [{ batchId: "x", batchNo: "X-9", productId: "susu", expiresOn: "2026-12-18", qty: 3 }],
    });
    expect(tasks[0]?.title).toBe("Tarik Susu UHT 1 L batch X-9 dari rak");
    expect(tasks[0]?.impact).toBe(54_000);
  });
});

describe("recount tasks", () => {
  it("appears after two stocktakes in a row found a difference", () => {
    const tasks = dailyTasks(
      input({
        forecasts: new Map(),
        stocktakeVariances: new Map([["mie", [0, -3, -2]]]),
      }),
    );
    expect(tasks[0]).toMatchObject({ kind: "recount", impact: 6_000 });
    expect(tasks[0]?.detail).toContain("-3 dan -2");
  });

  it("appears when the ledger says stock is negative", () => {
    const tasks = dailyTasks(input({ forecasts: new Map(), onHand: new Map([["mie", -4]]) }));
    expect(tasks[0]?.kind).toBe("recount");
  });
});

describe("ordering and summary", () => {
  it("puts the biggest Rupiah impact first", () => {
    const tasks = dailyTasks(
      input({
        products: [
          product({ id: "mie", name: "Mi" }),
          product({ id: "kopi", name: "Kopi Bubuk 1 kg", sellPrice: 120_000 }),
        ],
        forecasts: new Map([
          ["mie", fc({})],
          ["kopi", fc({ avgDailyDemand: 1 })],
        ]),
      }),
    );
    expect(tasks.map((t) => t.productId)).toEqual(["kopi", "mie"]);
    expect(summarize(tasks)).toEqual({ count: 2, totalImpact: 360_000 + 105_000, byKind: { reorder: 2, expiry: 0, recount: 0 } });
  });
});

describe("purchase orders", () => {
  const products = [
    product({ id: "mie", name: "Mi Goreng" }),
    product({ id: "kecap", name: "Kecap Manis 520 ml", orderUnit: { unit: "dus", factor: 12 } }),
    product({ id: "gula", name: "Gula 1 kg", supplierId: null }),
  ];
  const suppliers = [{ id: "s1", name: "CV Sumber Pangan", contactName: "Bu Lina", whatsappPhone: "+62 812-3456-7890", leadTimeDays: 3 }];
  const tasks = dailyTasks(
    input({
      products,
      forecasts: new Map([
        ["mie", fc({})],
        ["kecap", fc({ suggestedQty: 24 })],
        ["gula", fc({ suggestedQty: 20 })],
      ]),
    }),
  ).filter((t): t is ReorderTask => t.kind === "reorder");

  it("groups reorder tasks into one draft per supplier", () => {
    const { drafts, withoutSupplier } = draftsFromTasks(tasks, products, suppliers, today);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.lines.map((l) => [l.name, l.qty, l.unit])).toEqual([
      ["Kecap Manis 520 ml", 2, "dus"],
      ["Mi Goreng", 4, "dus"],
    ]);
    expect(drafts[0]?.expectedOn).toBe("2026-12-23");
    expect(withoutSupplier.map((t) => t.productId)).toEqual(["gula"]);
  });

  it("writes the WhatsApp message and a wa.me link that sends nothing by itself", () => {
    const { drafts } = draftsFromTasks(tasks, products, suppliers, today);
    const text = whatsappMessage(drafts[0]!, {
      businessName: "Toko Sumber Rejeki",
      orderNumber: orderNumber(2026, 42),
      contactName: "Bu Lina",
      senderName: "Hendra",
    });
    expect(text).toMatchInlineSnapshot(`
      "Halo Bu Lina,
      Toko Sumber Rejeki mau pesan barang berikut (PO-2026-0042):

      1. Kecap Manis 520 ml (KECAP): 2 dus
      2. Mi Goreng (MIE): 4 dus

      Bisa dikirim paling lambat Rab, 23 Des 2026?
      Mohon kabari bila ada yang kosong atau harganya berubah. Terima kasih.

      Hendra"
    `);
    const link = whatsappLink(suppliers[0]!.whatsappPhone, text);
    expect(link.startsWith("https://wa.me/6281234567890?text=Halo%20Bu%20Lina")).toBe(true);
  });

  it("rejects a phone number that cannot be real", () => {
    expect(() => whatsappLink("0812", "x")).toThrow(RangeError);
  });
});

describe("taskDueLabel", () => {
  const base = { key: "k", productId: "p", title: "t", detail: "d", impact: 1, impactLabel: "Rp1" };
  it("words overdue reorders as late", () => {
    expect(taskDueLabel({ ...base, kind: "reorder", dueOn: "2026-12-15" } as DailyTask, "2026-12-21")).toEqual({ text: "Terlambat 6 hari", late: true });
  });
  it("counts days left before an expiry", () => {
    expect(taskDueLabel({ ...base, kind: "expiry", dueOn: "2026-12-24", expired: false } as DailyTask, "2026-12-21")).toEqual({ text: "3 hari lagi", late: false });
  });
});
