import { type IsoDate, dayOfWeek } from "./dates";

const rupiah = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Rp12.500, -Rp3.000 */
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp${rupiah.format(Math.abs(Math.round(amount)))}`;
}

/** Short form for summaries: Rp950 rb, Rp1,2 jt, Rp3,4 M. */
export function formatRupiahShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  const short = (value: number, unit: string) =>
    `${sign}Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value)} ${unit}`;
  if (abs >= 1e9) return short(abs / 1e9, "M");
  if (abs >= 1e6) return short(abs / 1e6, "jt");
  if (abs >= 1e3) return short(abs / 1e3, "rb");
  return formatRupiah(amount);
}

/** 1.204 or 12,5 */
export function formatNumber(value: number): string {
  return decimal.format(value);
}

/** 20 Des 2026, or Sen, 20 Des 2026 with the weekday. */
export function formatDate(date: IsoDate, options: { weekday?: boolean } = {}): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const base = `${d} ${MONTHS[m - 1]} ${y}`;
  return options.weekday ? `${WEEKDAYS[dayOfWeek(date)]}, ${base}` : base;
}

/** Weekday name in full, for messages: "Kamis". */
export function weekdayName(date: IsoDate): string {
  return ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][dayOfWeek(date)]!;
}
