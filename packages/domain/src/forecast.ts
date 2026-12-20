import { type IsoDate, addDays, dayOfWeek, daysBetween } from "./dates";

export interface ForecastInput {
  today: IsoDate;
  onHand: number;
  /** Units leaving as sale or usage per day. Missing days count as zero. */
  dailyDemand: ReadonlyMap<IsoDate, number>;
  /** First day the product could have sold; days before it are not history. */
  firstSaleOn: IsoDate | null;
  leadTimeDays: number;
  safetyDays: number;
  /** Days of demand an order should cover after it arrives. */
  coverDays?: number;
  /** Quantity already on open purchase orders. */
  onOrder?: number;
  /** Order in multiples of this many base units (a carton of 40 = 40). */
  packSize?: number;
}

export type Confidence = "low" | "medium" | "high";

export interface Forecast {
  method: "weighted_ma_weekly_seasonal";
  windowDays: number;
  historyDays: number;
  /** Weighted average units per day, before the weekday factor. */
  avgDailyDemand: number;
  /** Multiplier per weekday, index 0 = Sunday. */
  weekdayFactors: number[];
  /** Fractional days until stock reaches zero; null when nothing sells. */
  daysLeft: number | null;
  stockoutOn: IsoDate | null;
  reorderBy: IsoDate | null;
  suggestedQty: number;
  /** Days of sales the suggested quantity covers after it arrives. */
  coverDays: number;
  confidence: Confidence;
}

export const FORECAST_WINDOW = 28;
const HORIZON = 365;

/**
 * Weighted moving average over the last 28 days (recent days weigh more),
 * shaped by a weekday factor so weekends can sell more than weekdays. The
 * stock is then walked forward day by day until it runs out.
 */
export function forecast(input: ForecastInput): Forecast {
  const { today, onHand, dailyDemand, leadTimeDays, safetyDays } = input;
  const coverDays = input.coverDays ?? 14;
  const onOrder = input.onOrder ?? 0;
  const packSize = input.packSize && input.packSize > 0 ? input.packSize : 1;

  const historyDays =
    input.firstSaleOn === null
      ? 0
      : Math.max(0, Math.min(FORECAST_WINDOW, daysBetween(input.firstSaleOn, today)));

  // age 1 = yesterday. Today is excluded because it is not over yet.
  const window: { date: IsoDate; qty: number; weight: number }[] = [];
  for (let age = 1; age <= historyDays; age++) {
    const date = addDays(today, -age);
    window.push({ date, qty: Math.max(0, dailyDemand.get(date) ?? 0), weight: FORECAST_WINDOW + 1 - age });
  }

  const weightSum = window.reduce((s, d) => s + d.weight, 0);
  const avgDailyDemand = weightSum === 0 ? 0 : window.reduce((s, d) => s + d.qty * d.weight, 0) / weightSum;

  const weekdayFactors = weekdayShape(window, historyDays);
  const demandOn = (date: IsoDate) => avgDailyDemand * weekdayFactors[dayOfWeek(date)]!;

  let daysLeft: number | null = null;
  let stockoutOn: IsoDate | null = null;
  if (onHand <= 0) {
    daysLeft = 0;
    stockoutOn = today;
  } else if (avgDailyDemand > 0) {
    let remaining = onHand;
    for (let i = 0; i < HORIZON; i++) {
      const date = addDays(today, i);
      const need = demandOn(date);
      if (need >= remaining) {
        daysLeft = i + (need === 0 ? 0 : remaining / need);
        stockoutOn = date;
        break;
      }
      remaining -= need;
    }
  }

  const reorderBy = stockoutOn === null ? null : addDays(stockoutOn, -(leadTimeDays + safetyDays));

  let needed = 0;
  for (let i = 0; i < leadTimeDays + safetyDays + coverDays; i++) needed += demandOn(addDays(today, i));
  const shortBy = needed - Math.max(0, onHand) - onOrder;
  const suggestedQty = shortBy <= 0 ? 0 : Math.ceil(shortBy / packSize) * packSize;

  return {
    method: "weighted_ma_weekly_seasonal",
    windowDays: FORECAST_WINDOW,
    historyDays,
    avgDailyDemand: round2(avgDailyDemand),
    weekdayFactors: weekdayFactors.map(round2),
    daysLeft: daysLeft === null ? null : Math.round(daysLeft * 10) / 10,
    stockoutOn,
    reorderBy,
    suggestedQty,
    coverDays,
    confidence: confidenceOf(window.map((d) => d.qty), historyDays),
  };
}

/**
 * Mean demand per weekday relative to the overall mean, normalised so the
 * seven factors average to 1. With short history the shape is pulled toward
 * flat so two busy Saturdays do not dominate.
 */
function weekdayShape(window: readonly { date: IsoDate; qty: number }[], historyDays: number): number[] {
  const sums = Array<number>(7).fill(0);
  const counts = Array<number>(7).fill(0);
  for (const d of window) {
    const dow = dayOfWeek(d.date);
    sums[dow]! += d.qty;
    counts[dow]! += 1;
  }
  const total = window.reduce((s, d) => s + d.qty, 0);
  if (total === 0 || window.length === 0) return Array<number>(7).fill(1);

  const overall = total / window.length;
  const raw = sums.map((s, i) => (counts[i]! === 0 ? 1 : s / counts[i]! / overall));
  const trust = Math.min(1, historyDays / FORECAST_WINDOW);
  const shrunk = raw.map((f) => 1 + (f - 1) * trust);
  const mean = shrunk.reduce((s, f) => s + f, 0) / 7;
  return shrunk.map((f) => f / mean);
}

function confidenceOf(quantities: readonly number[], historyDays: number): Confidence {
  if (historyDays < 14) return "low";
  const mean = quantities.reduce((s, q) => s + q, 0) / quantities.length;
  if (mean === 0) return "low";
  const variance = quantities.reduce((s, q) => s + (q - mean) ** 2, 0) / quantities.length;
  const cv = Math.sqrt(variance) / mean;
  if (cv > 1) return "low";
  if (cv > 0.6 || historyDays < FORECAST_WINDOW) return "medium";
  return "high";
}

const round2 = (n: number) => Math.round(n * 100) / 100;
