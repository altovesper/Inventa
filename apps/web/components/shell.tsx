"use client";

import { BUSINESS_LOGOS } from "@inventa/db/logos";
import { BookOpen, Boxes, Check, ChevronDown, ClipboardList, RotateCcw, Search } from "lucide-react";
import { APP_WRAP } from "./stockroom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type TenantSummary, resetDemoData, useData } from "@/lib/data";
import { InventaMark, Kbd, ScriptaLogo, cx } from "./ui";

export const BUSINESS_LABEL = { grocery: "Toko kelontong", cafe: "Kafe", pharmacy: "Apotek" } as const;
export const ROLE_LABEL = { owner: "Pemilik", manager: "Manajer", warehouse_staff: "Staf gudang", viewer: "Pengamat" } as const;

export function Shell({ tenant, taskCount, children }: { tenant: TenantSummary; taskCount?: number; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/app/${tenant.slug}`;

  const nav = [
    { href: `${base}/hari-ini`, label: "Hari ini", icon: ClipboardList, count: taskCount, keys: "G H" },
    { href: `${base}/produk`, label: "Produk", icon: Boxes, count: undefined, keys: "G P" },
    { href: `${base}/panduan`, label: "Panduan", icon: BookOpen, count: undefined, keys: "G U" },
  ];
  const current = nav.find((n) => pathname.startsWith(n.href));

  // Two-key navigation: G then H goes to Hari ini, G then P to Produk.
  useEffect(() => {
    let armed = false;
    let timer: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      const key = e.key.toLowerCase();
      if (armed) {
        armed = false;
        if (key === "h") router.push(`${base}/hari-ini`);
        if (key === "p") router.push(`${base}/produk`);
        if (key === "u") router.push(`${base}/panduan`);
        return;
      }
      if (key === "g") {
        armed = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => (armed = false), 900);
      }
      if (key === "/") {
        e.preventDefault();
        router.push(`${base}/produk?cari=1`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [base, router]);

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(60px+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#isi" className="btn absolute -top-14 left-3 z-50 h-10 bg-price px-4 text-ink focus:top-3">
        Lompat ke isi
      </a>
      {/* Same wall as the page band under it, so the two read as one header. */}
      <header className="wall sticky top-0 z-20">
        <div className={cx(APP_WRAP, "flex h-[64px] items-center gap-3 xl:gap-5")}>
          <Link href={`${base}/hari-ini`} className="flex shrink-0 items-center gap-2.5" aria-label="Inventa, ke Hari ini">
            <InventaMark size={32} />
            <span className="font-display text-[22px] font-semibold tracking-[-0.01em] text-cream">Inventa</span>
          </Link>

          <nav aria-label="Menu utama" className="ml-2 hidden shrink-0 gap-1 md:flex xl:ml-6">
            {nav.map((item) => {
              const active = item === current;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={`${item.label} (${item.keys})`}
                  className={cx(
                    "flex h-9 items-center gap-2 whitespace-nowrap rounded-xs px-3 text-[14px] font-semibold transition-colors duration-150",
                    active ? "bg-cream text-ink" : "text-cream/90 hover:bg-white/10 hover:text-cream",
                  )}
                >
                  {item.label}
                  {item.count ? (
                    <span className="min-w-5 rounded-[2px] bg-rust px-1.5 text-center font-mono text-[11px] leading-[18px] text-white tabular">
                      {item.count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => router.push(`${base}/produk?cari=1`)}
            aria-label="Cari produk atau SKU"
            className="ml-auto hidden h-10 w-44 min-w-0 items-center gap-2 rounded-xs px-3 text-left md:flex text-[13.5px] text-cream-dim shadow-[inset_0_0_0_1px_#f4eedd47] transition-colors hover:text-cream hover:shadow-[inset_0_0_0_1px_#f4eedd99] xl:w-72"
          >
            <Search aria-hidden size={15} className="shrink-0" />
            <span className="truncate">Cari produk atau SKU</span>
            <Kbd onDark className="ml-auto">/</Kbd>
          </button>

          <TenantMenu current={tenant} />
        </div>
      </header>

      <main id="isi" className="flex-1 pb-12 md:pb-16">
        {children}
      </main>

      {/* Phones get a thumb-reach tab bar, the same three places plus search. */}
      <nav
        aria-label="Menu utama"
        className="wall fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-black/30 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[...nav, { href: `${base}/produk?cari=1`, label: "Cari", icon: Search, count: undefined, keys: "/" }].map((item) => {
          const active = item === current;
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cx("relative flex h-[60px] flex-col items-center justify-center gap-1 text-[11.5px] font-semibold", active ? "text-price" : "text-cream/80")}
            >
              {active ? <span aria-hidden className="absolute inset-x-5 top-0 h-[3px] bg-price" /> : null}
              <Icon aria-hidden size={21} strokeWidth={2} />
              {item.label}
              {item.count ? (
                <span className="absolute left-[calc(50%+6px)] top-2 min-w-[18px] rounded-[2px] bg-rust px-1 text-center font-mono text-[10.5px] leading-[17px] text-white tabular">
                  {item.count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <footer className="border-t border-ink/10">
        <div className={cx(APP_WRAP, "flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-3 text-[12.5px] text-muted")}>
          <ScriptaLogo size={20} tone="ink" />
          <span>
            Dibangun oleh <strong className="text-ink">SCRIPTA Team</strong>. Nama usaha dan orang di layar adalah karangan.
          </span>
          <a href="https://scripta.web.id" target="_blank" rel="noopener noreferrer" className="ml-auto underline underline-offset-2 hover:text-ink">
            scripta.web.id
          </a>
        </div>
      </footer>
    </div>
  );
}

/** Business and person in one box, like the progress box in the family headers. */
function TenantMenu({ current }: { current: TenantSummary }) {
  const { tenants, user, users, setUser } = useData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative ml-auto shrink-0 md:ml-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-[min(220px,calc(100vw-190px))] items-center gap-2.5 rounded-xs px-2 text-left text-cream shadow-[inset_0_0_0_1px_#f4eedd47] transition-colors hover:shadow-[inset_0_0_0_1px_#f4eedd99] xl:w-[260px]"
      >
        <TenantMark tenant={current} size={28} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-bold">{current.name}</span>
          <span className="block truncate text-[11.5px] text-cream-dim">
            {user.name.replace(/^apt\.\s*/, "").split(" ")[0]}, {ROLE_LABEL[current.role].toLowerCase()}
          </span>
        </span>
        <ChevronDown aria-hidden size={16} className={cx("text-cream-dim transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div role="menu" className="sheet absolute right-0 top-[calc(100%+10px)] z-30 w-[min(320px,calc(100vw-24px))] overflow-hidden text-ink">
          <p className="border-b border-line bg-paper px-4 py-2.5 text-[12.5px] font-semibold text-muted">Usaha yang bisa kamu buka</p>
          <div className="py-1">
            {tenants.map((t) => (
              <Link
                key={t.id}
                role="menuitemradio"
                aria-checked={t.id === current.id}
                href={`/app/${t.slug}/hari-ini`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-paper"
              >
                <TenantMark tenant={t} size={26} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[13.5px] font-bold">{t.name}</span>
                  <span className="text-[12px] text-muted">
                    {BUSINESS_LABEL[t.businessType]}, kamu {ROLE_LABEL[t.role].toLowerCase()}
                  </span>
                </span>
                {t.id === current.id ? <Check aria-hidden size={16} strokeWidth={2.5} className="text-teal" /> : null}
              </Link>
            ))}
          </div>

          <div className="border-t border-line px-4 py-3">
            <label htmlFor="demo-user" className="text-[12.5px] font-semibold text-muted">
              Masuk sebagai
            </label>
            <select
              id="demo-user"
              value={user.id}
              onChange={(e) => {
                setUser(e.target.value);
                setOpen(false);
                router.push("/app");
              }}
              className="mt-1.5 h-9 w-full rounded-xs border border-ink/40 bg-sheet px-2 text-[13px] font-medium"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[12px] leading-4 text-muted">
              Tiap orang hanya melihat usaha tempat ia terdaftar. Coba Yusuf untuk peran pengamat.
            </p>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => void resetDemoData()}
            className="flex w-full items-center gap-2 border-t border-line bg-paper px-4 py-2.5 text-left text-[13px] font-bold text-rust hover:bg-rust-soft"
          >
            <RotateCcw aria-hidden size={14} strokeWidth={2.5} /> Kembalikan data ke awal
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Sample logo of a demo business; same artwork as the mobile app. */
export function TenantMark({ tenant, size = 22 }: { tenant: Pick<TenantSummary, "accentColor" | "businessType">; size?: number }) {
  const logo = BUSINESS_LOGOS[tenant.businessType];
  const radius = logo.shape === "circle" ? size / 2 : logo.shape === "rounded" ? size * 0.28 : size * 0.12;
  return (
    <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <rect width={size} height={size} rx={radius} fill={tenant.accentColor} />
      <g transform={`translate(${size * 0.2} ${size * 0.2}) scale(${(size * 0.6) / 256})`}>
        <path d={logo.path} fill="#FFFDF8" />
      </g>
    </svg>
  );
}
