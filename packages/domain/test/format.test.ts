import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatDate, formatNumber, formatRupiah, formatRupiahShort, isIsoDate } from "../src";

describe("Indonesian formats", () => {
  it("formats Rupiah without decimals", () => {
    expect(formatRupiah(12_500)).toBe("Rp12.500");
    expect(formatRupiah(-3_000)).toBe("-Rp3.000");
    expect(formatRupiah(1_204_999.6)).toBe("Rp1.205.000");
  });

  it("shortens large amounts for summaries", () => {
    expect(formatRupiahShort(950_000)).toBe("Rp950 rb");
    expect(formatRupiahShort(1_250_000)).toBe("Rp1,3 jt");
    expect(formatRupiahShort(800)).toBe("Rp800");
  });

  it("formats numbers and dates", () => {
    expect(formatNumber(1204)).toBe("1.204");
    expect(formatNumber(12.5)).toBe("12,5");
    expect(formatDate("2026-12-21", { weekday: true })).toBe("Sen, 21 Des 2026");
    expect(formatDate("2027-01-05")).toBe("5 Jan 2027");
  });
});

describe("dates", () => {
  it("does calendar arithmetic across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-12-20", "2027-01-02")).toBe(13);
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("validates ISO dates", () => {
    expect(isIsoDate("2026-12-20")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("20-12-2026")).toBe(false);
  });
});
