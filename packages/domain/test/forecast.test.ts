import { describe, expect, it } from "vitest";
import { type IsoDate, addDays, dayOfWeek, forecast } from "../src";

const today = "2026-12-20"; // Sunday

function history(days: number, qtyFor: (date: IsoDate) => number) {
  const map = new Map<IsoDate, number>();
  for (let age = 1; age <= days; age++) {
    const d = addDays(today, -age);
    map.set(d, qtyFor(d));
  }
  return map;
}

const base = { today, leadTimeDays: 2, safetyDays: 1 };

describe("forecast", () => {
  it("with flat demand, days left is stock divided by daily sales", () => {
    const f = forecast({ ...base, onHand: 50, dailyDemand: history(28, () => 10), firstSaleOn: addDays(today, -60) });
    expect(f.avgDailyDemand).toBe(10);
    expect(f.weekdayFactors.every((x) => x === 1)).toBe(true);
    expect(f.daysLeft).toBe(5);
    expect(f.stockoutOn).toBe(addDays(today, 4));
    expect(f.reorderBy).toBe(addDays(today, 1));
    expect(f.confidence).toBe("high");
  });

  it("learns that weekends sell more", () => {
    const f = forecast({
      ...base,
      onHand: 100,
      dailyDemand: history(28, (d) => ([0, 6].includes(dayOfWeek(d)) ? 20 : 8)),
      firstSaleOn: addDays(today, -90),
    });
    const [sun, mon, , , , , sat] = f.weekdayFactors as [number, number, number, number, number, number, number];
    expect(sat).toBeGreaterThan(1.5);
    expect(sun).toBeGreaterThan(1.5);
    expect(mon).toBeLessThan(1);
    expect(f.weekdayFactors.reduce((s, x) => s + x, 0)).toBeCloseTo(7, 1);
  });

  it("weighs recent days more, so a rising trend runs out sooner than a flat average says", () => {
    const rising = forecast({
      ...base,
      onHand: 100,
      dailyDemand: history(28, (d) => (d >= addDays(today, -7) ? 20 : 5)),
      firstSaleOn: addDays(today, -60),
    });
    const plainAverage = (7 * 20 + 21 * 5) / 28;
    expect(rising.avgDailyDemand).toBeGreaterThan(plainAverage);
  });

  it("returns no stockout when nothing sells", () => {
    const f = forecast({ ...base, onHand: 10, dailyDemand: new Map(), firstSaleOn: null });
    expect(f.daysLeft).toBeNull();
    expect(f.reorderBy).toBeNull();
    expect(f.suggestedQty).toBe(0);
    expect(f.confidence).toBe("low");
  });

  it("treats empty stock as already out today", () => {
    const f = forecast({ ...base, onHand: 0, dailyDemand: history(28, () => 3), firstSaleOn: addDays(today, -60) });
    expect(f.daysLeft).toBe(0);
    expect(f.stockoutOn).toBe(today);
  });

  it("rounds the suggestion up to whole cartons and subtracts what is already ordered", () => {
    const input = { ...base, onHand: 10, dailyDemand: history(28, () => 10), firstSaleOn: addDays(today, -60), packSize: 40 };
    // need (2 + 1 + 14) * 10 = 170, minus 10 on hand = 160 -> 4 cartons
    expect(forecast(input).suggestedQty).toBe(160);
    expect(forecast({ ...input, onOrder: 150 }).suggestedQty).toBe(40);
    expect(forecast({ ...input, onOrder: 200 }).suggestedQty).toBe(0);
  });

  it("has low confidence with under two weeks of history", () => {
    const f = forecast({ ...base, onHand: 30, dailyDemand: history(10, () => 4), firstSaleOn: addDays(today, -10) });
    expect(f.historyDays).toBe(10);
    expect(f.confidence).toBe("low");
  });

  it("ignores days before the product existed", () => {
    const f = forecast({ ...base, onHand: 30, dailyDemand: history(7, () => 6), firstSaleOn: addDays(today, -7) });
    expect(f.avgDailyDemand).toBe(6);
  });
});
