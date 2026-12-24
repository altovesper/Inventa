"use client";

import { addDays, daysBetween, forecast, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { useId, useMemo, useState } from "react";
import type { LandingData } from "@/lib/landing-data";
import { cx } from "../ui";

/** The real forecast function from packages/domain, run in the page with the seed's sales. */
export function ForecastDemo({ demo, today }: { demo: LandingData["demo"]; today: string }) {
  const [onHand, setOnHand] = useState(demo.onHand);
  const [lead, setLead] = useState(demo.leadTimeDays);
  const demand = useMemo(() => new Map(demo.demand), [demo.demand]);

  const f = forecast({
    today,
    onHand,
    dailyDemand: demand,
    firstSaleOn: demo.firstSaleOn,
    leadTimeDays: lead,
    safetyDays: demo.safetyDays,
    coverDays: demo.coverDays,
    packSize: demo.packSize,
  });
  const late = f.reorderBy !== null && f.reorderBy < today;
  const due = f.reorderBy !== null && f.reorderBy <= today;
  const packs = Math.round(f.suggestedQty / demo.packSize);
  const max = Math.max(1, ...demo.demand.map(([, q]) => q));

  return (
    <div className="sheet grid overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="border-ink/15 p-5 max-md:border-b sm:p-7 md:border-r">
        <p className="text-[12.5px] font-semibold text-muted">Produk contoh</p>
        <p className="mt-1 font-display text-[24px] font-bold leading-8">{demo.productName}</p>
        <p className="mt-1 text-[13.5px] text-muted">
          Terjual rata-rata {formatNumber(f.avgDailyDemand)} {demo.unit} per hari, dijual per {demo.packUnit} isi {demo.packSize}
        </p>

        <Slider
          label="Stok di rak sekarang"
          value={onHand}
          min={0}
          max={120}
          unit={demo.unit}
          onChange={setOnHand}
        />
        <Slider label="Pemasok butuh waktu" value={lead} min={1} max={10} unit="hari" onChange={setLead} />

        <button
          type="button"
          onClick={() => (setOnHand(demo.onHand), setLead(demo.leadTimeDays))}
          className="mt-6 text-[13px] font-bold text-teal underline-offset-2 hover:underline"
        >
          Kembalikan ke angka awal
        </button>
      </div>

      <div className="flex flex-col p-5 sm:p-7">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
          <Result label="Stok cukup untuk" value={f.daysLeft === null ? "—" : `${formatNumber(f.daysLeft)} hari`} />
          <Result label="Habis pada" value={f.stockoutOn ? formatDate(f.stockoutOn, { weekday: true }) : "—"} />
          <Result
            label="Pesan paling lambat"
            value={f.reorderBy ? formatDate(f.reorderBy, { weekday: true }) : "—"}
            tone={due ? "rust" : undefined}
          />
          <Result label="Saran pesan" value={packs > 0 ? `${formatNumber(packs)} ${demo.packUnit}` : "Belum perlu"} />
        </div>

        <p
          aria-live="polite"
          className={cx(
            "mt-6 rounded-sm border-[1.5px] px-4 py-3 text-[14px] leading-6",
            due ? "border-rust/50 bg-rust-soft" : "border-teal/40 bg-teal-soft",
          )}
        >
          {f.reorderBy === null
            ? "Barang ini tidak bergerak, jadi tidak perlu dipesan."
            : late
              ? `Sudah terlambat ${daysBetween(f.reorderBy, today)} hari. Muncul di urutan atas daftar kerja hari ini, dengan risiko sekitar ${formatRupiah(Math.round(f.avgDailyDemand * Math.max(1, lead) * demo.sellPrice))} penjualan hilang.`
              : due
                ? "Harus dipesan hari ini. Muncul di daftar kerja hari ini."
                : `Aman. Inventa baru mengingatkan pada ${formatDate(f.reorderBy, { weekday: true })}, ${daysBetween(today, f.reorderBy)} hari lagi.`}
        </p>

        <figure className="mt-auto pt-6">
          <figcaption className="flex justify-between text-[12px] text-muted">
            <span>Penjualan 28 hari terakhir</span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 bg-teal" /> akhir pekan
            </span>
          </figcaption>
          <div className="mt-2 flex h-20 items-end gap-[3px] border-b-[1.5px] border-ink" aria-hidden>
            {demo.demand.map(([day, q]) => {
              const weekend = [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
              return (
                <span
                  key={day}
                  className={cx("flex-1", weekend ? "bg-teal" : "bg-teal/35")}
                  style={{ height: `${Math.max(3, (q / max) * 100)}%` }}
                />
              );
            })}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[11px] text-muted">
            <span>{formatDate(addDays(today, -28))}</span>
            <span>{formatDate(addDays(today, -1))}</span>
          </div>
        </figure>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="mt-7">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[14px] font-bold">
          {label}
        </label>
        <span className="font-display text-[22px] font-bold tabular">
          {formatNumber(value)} <span className="text-[14px] font-medium text-muted">{unit}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-teal"
      />
      <div className="flex justify-between font-mono text-[11px] text-faint">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

function Result({ label, value, tone }: { label: string; value: string; tone?: "rust" }) {
  return (
    <div className="border-t-[1.5px] border-ink pt-2">
      <p className="label-mono">{label}</p>
      <p className={cx("mt-1 font-display text-[24px] font-bold leading-7 tabular", tone === "rust" && "text-rust")}>{value}</p>
    </div>
  );
}
