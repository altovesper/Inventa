"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import type { ShelfProduct, ShelfTask } from "@/lib/shelf";
import { fillFor } from "@/lib/shelf";
import { ShelfScene } from "./shelf-scene";
import { cx } from "./ui";

export const APP_WRAP = "mx-auto w-full max-w-[1760px] px-[clamp(20px,2.4vw,40px)]";

const NUMBER_WORDS = ["Tidak ada", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh"];

/** "Empat" for 4, digits past ten, the way people write counts in a sentence. */
export function countWord(n: number, lower = false) {
  const w = NUMBER_WORDS[n] ?? String(n);
  return lower ? w.toLowerCase() : w;
}

/**
 * The top of every app screen: the stockroom wall with a greeting, then the
 * business's own shelf, whose steel lip is the edge into the work area.
 */
export function PageBand({
  title,
  lede,
  aside,
  shelf,
}: {
  title: ReactNode;
  lede?: ReactNode;
  aside?: ReactNode;
  shelf?: { products: ShelfProduct[]; tasks: ShelfTask[]; selectedKey?: string | null; onSelect?: (key: string) => void; label: string };
}) {
  const strip = useRef<HTMLDivElement>(null);
  // On narrow screens the shelf scrolls sideways; keep the lit item in view.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const box = strip.current;
      const lamp = box?.querySelector<SVGGElement>(".shelf-lamp");
      if (!box || !lamp || box.scrollWidth <= box.clientWidth) return;
      const r = lamp.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      box.scrollTo({ left: box.scrollLeft + r.left + r.width / 2 - b.left - b.width / 2, behavior: "smooth" });
    }, 450);
    return () => window.clearTimeout(t);
  }, [shelf?.selectedKey]);

  return (
    <section className="wall">
      <div className={cx(APP_WRAP, "grid items-end gap-x-10 gap-y-4 pb-1 pt-7 lg:grid-cols-[minmax(0,1fr)_auto]")}>
        <div className="min-w-0">
          <h1 className="max-w-[30ch] text-[clamp(30px,2.6vw,40px)] font-bold leading-[1.06] tracking-[-0.01em] text-cream">{title}</h1>
          {lede ? <div className="mt-2.5 max-w-[72ch] text-[16px] leading-[1.55] text-[#dfe6e1]">{lede}</div> : null}
        </div>
        {aside ? <div className="text-[13px] leading-5 text-cream-dim lg:text-right">{aside}</div> : null}
      </div>
      {shelf ? (
        <div ref={strip} className="no-scrollbar mt-3 overflow-x-auto overflow-y-hidden overscroll-x-contain">
          <ShelfScene variant="strip" {...shelf} className="min-w-[1000px]" />
        </div>
      ) : (
        <div aria-hidden className="mt-6 h-[26px] bg-steel shadow-[inset_0_7px_0_#98aaa2,0_5px_0_#00000047]" />
      )}
    </section>
  );
}

/** Small carton whose fill is the stock left; dashed and empty when it ran out. */
export function CartonGauge({ product, tint, className }: { product: Pick<ShelfProduct, "onHand" | "daysLeft">; tint?: string; className?: string }) {
  const f = fillFor(product);
  const empty = f === 0;
  const stroke = empty ? "#b2421c" : "#241b13";
  const dash = empty ? "4 3" : undefined;
  return (
    <svg aria-hidden width="46" height="44" viewBox="0 0 46 44" className={className}>
      <rect x="3" y="12" width="36" height="30" fill={empty ? "none" : "#efe2cb"} stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} />
      {!empty ? <rect x="3.7" y={12.7 + 28.6 * (1 - f)} width="34.6" height={28.6 * f} fill={tint ?? "#c99459"} /> : null}
      <path d="M3 12 l7 -8 h33 l-4 8" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} strokeLinejoin="round" />
      <path d="M39 12 l4 -8 v30 l-4 8" fill={empty ? "none" : "#a8743f"} stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} strokeLinejoin="round" />
      {empty ? (
        <text x="21" y="32" textAnchor="middle" className="font-hand" fontSize="11" fontWeight="700" fill="#b2421c">
          habis
        </text>
      ) : null}
    </svg>
  );
}

export const PAGE_SIZE = 5;

/** Pager for lists of five rows: "1 sampai 5 dari 22" and two buttons. */
export function Pager({ page, total, onPage, noun }: { page: number; total: number; onPage: (p: number) => void; noun: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <div className="flex h-14 items-center justify-between border-t border-line px-5 text-[13px] text-muted">
      <span className="tabular">
        {from} sampai {to} dari {total} {noun}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
          className="flex size-11 items-center justify-center rounded-xs border border-line bg-sheet md:size-9 text-ink hover:bg-paper disabled:opacity-35"
        >
          <ChevronLeft size={16} strokeWidth={2.25} />
        </button>
        <span className="min-w-12 text-center tabular">
          {page + 1}/{pages}
        </span>
        <button
          type="button"
          aria-label="Halaman berikutnya"
          disabled={page >= pages - 1}
          onClick={() => onPage(page + 1)}
          className="flex size-11 items-center justify-center rounded-xs border border-line bg-sheet md:size-9 text-ink hover:bg-paper disabled:opacity-35"
        >
          <ChevronRight size={16} strokeWidth={2.25} />
        </button>
      </div>
    </div>
  );
}
