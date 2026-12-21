"use client";

import { DEMO_TODAY } from "@inventa/db";
import { BUSINESS_LOGOS } from "@inventa/db/logos";
import { formatDate } from "@inventa/domain";
import { BookOpen, Boxes, Check, ChevronDown, ClipboardList, RotateCcw, Search } from "lucide-react";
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
    <div className="flex min-h-dvh flex-col">
      <a href="#isi" className="btn absolute -top-14 left-3 z-50 h-10 bg-brass px-4 text-ink focus:top-3">
        Lompat ke isi
      </a>
      <header className="sticky top-0 z-20">
        <div className="bg-pine text-sheet">
          <div className="mx-auto flex h-[68px] max-w-[1520px] items-center gap-4 px-8 xl:gap-6">
            <Link href={`${base}/hari-ini`} className="group flex shrink-0 items-center gap-3" aria-label="Inventa, ke Hari ini">
              <InventaMark size={38}  />
              <span className="leading-none">
                <span className="block font-display text-[23px] font-semibold tracking-[-0.01em]">
                  Inventa
                </span>
                <span className="mt-1 hidden text-[11.5px] text-sheet/70 xl:block">Stok rapi, keputusan jelas.</span>
              </span>
            </Link>

            <nav aria-label="Menu utama" className="flex shrink-0 rounded-md bg-black/25 p-1 xl:ml-4">
              {nav.map((item) => {
                const active = item === current;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={`${item.label} (${item.keys})`}
                    className={cx(
                      "flex h-9 items-center gap-2 whitespace-nowrap rounded-sm px-3 text-[13.5px] xl:px-3.5 font-bold transition-colors duration-150",
                      active ? "bg-sheet text-ink" : "text-sheet/85 hover:bg-white/10 hover:text-sheet",
                    )}
                  >
                    <Icon aria-hidden size={16} strokeWidth={2.25} />
                    {item.label}
                    {item.count ? (
                      <span
                        className={cx(
                          "min-w-5 rounded-[3px] px-1.5 text-center font-mono text-[11px] leading-[18px] tabular",
                          active ? "bg-rust text-white" : "bg-brass text-ink",
                        )}
                      >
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
              className="ml-auto flex h-10 w-48 min-w-0 items-center gap-2 xl:w-64 rounded-sm border-[1.5px] border-sheet/30 bg-pine-deep px-3 text-left text-[13px] text-sheet/70 transition-colors hover:border-sheet/60 hover:text-sheet"
            >
              <Search aria-hidden size={15} className="shrink-0" />
              <span className="truncate">Cari produk atau SKU</span>
              <Kbd className="ml-auto border-sheet/40 bg-transparent text-sheet/80 shadow-none">/</Kbd>
            </button>

            <TenantMenu current={tenant} />
          </div>
        </div>
        <div className="barcode" aria-hidden />
      </header>

      <div className="border-b-2 border-ink/10 bg-sheet/70">
        <div className="mx-auto flex h-10 max-w-[1520px] items-center gap-2 px-8 text-[13px]">
          <span className="text-muted">{tenant.name}</span>
          <span className="text-faint">/</span>
          <span className="font-bold">{current?.label ?? ""}</span>
          <span className="ml-auto flex items-center gap-2 text-muted">
            <span className="label-mono">Tanggal demo</span>
            <span className="font-mono text-[12px] text-ink">{formatDate(DEMO_TODAY, { weekday: true })}</span>
            <span className="hidden text-faint xl:inline">· dikunci agar data contoh selalu sama</span>
          </span>
        </div>
      </div>

      <main id="isi" className="mx-auto w-full max-w-[1520px] flex-1 px-8 pb-16 pt-9">
        {children}
      </main>

      <footer className="border-t-2 border-ink/10">
        <div className="mx-auto flex h-14 max-w-[1520px] items-center gap-3 px-8 text-[12.5px] text-muted">
          <ScriptaLogo size={24} />
          <span>
            Proyek contoh oleh <strong className="text-ink">SCRIPTA Team</strong>. Semua usaha, orang, dan nomor di sini fiktif.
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
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-[232px] items-center gap-2.5 rounded-sm xl:w-[272px] border-[1.5px] border-sheet/30 px-2.5 text-left transition-colors hover:border-sheet/60"
      >
        <TenantMark tenant={current} size={28} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-bold">{current.name}</span>
          <span className="block truncate text-[11.5px] text-sheet/70">
            {user.name.split(" ")[0]} · {ROLE_LABEL[current.role]}
          </span>
        </span>
        <ChevronDown aria-hidden size={16} className={cx("text-sheet/70 transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div role="menu" className="sheet absolute right-0 top-[calc(100%+10px)] z-30 w-[320px] overflow-hidden text-ink">
          <p className="label-mono border-b-[1.5px] border-ink/15 bg-paper px-4 py-2">Usaha yang bisa kamu buka</p>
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
                    {BUSINESS_LABEL[t.businessType]} · {ROLE_LABEL[t.role]}
                  </span>
                </span>
                {t.id === current.id ? <Check aria-hidden size={16} strokeWidth={2.5} className="text-teal" /> : null}
              </Link>
            ))}
          </div>

          <div className="border-t-[1.5px] border-ink/15 px-4 py-3">
            <label htmlFor="demo-user" className="label-mono">
              Masuk sebagai (demo)
            </label>
            <select
              id="demo-user"
              value={user.id}
              onChange={(e) => {
                setUser(e.target.value);
                setOpen(false);
                router.push("/app");
              }}
              className="mt-1.5 h-9 w-full rounded-sm border-[1.5px] border-ink/60 bg-sheet px-2 text-[13px] font-medium"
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
            className="flex w-full items-center gap-2 border-t-[1.5px] border-ink/15 bg-paper px-4 py-2.5 text-left text-[13px] font-bold text-rust hover:bg-rust-soft"
          >
            <RotateCcw aria-hidden size={14} strokeWidth={2.5} /> Kembalikan data demo ke awal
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
